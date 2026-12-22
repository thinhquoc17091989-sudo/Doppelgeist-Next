/**
 * Publishing from the review (.kiro/specs/architecture-export, R12–R19): the settings saved through the
 * server's rules, Check connection's answers, the preview's page states, and the publish job, auto after
 * an approval included. twg is a fake throughout: nothing leaves the machine.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
// @ts-expect-error plain .mjs modules, no types
import { writeExport } from '../dev/export.mjs';
// @ts-expect-error
import { pageIdOf, readPublishSettings, savePublishSettings, whereLink, whereOf } from '../publish/settings.mjs';
// @ts-expect-error
import { checkConnection, twgRunner } from '../publish/confluence.mjs';
// @ts-expect-error
import { readPublishLog } from '../publish/log.mjs';
// @ts-expect-error
import { publishJobs } from '../publish/job.mjs';
// @ts-expect-error
import { runPublish } from '../bin/publish.mjs';
// @ts-expect-error
import { doppelDevApi } from '../dev/api-plugin.mjs';

const SHOP = '# shop\n\n```mermaid\nflowchart TD\n  %% detail: shop/checkout\n  Checkout[Checkout]\n  Orders[Orders]\n  Checkout -->|place order| Orders\n```\n\n| Element | Responsibility | Requirements | Status | Code |\n|---|---|---|---|---|\n| Checkout | Takes payment. | R1 | approved | - |\n| Orders | Keeps orders. | R2 | approved | - |\n';
const CHECKOUT = '# shop/checkout\n\n```mermaid\nflowchart TD\n  Cart[Cart]\n  Pay[Payment]\n  Cart -->|totals| Pay\n```\n\n| Element | Responsibility | Requirements | Status | Code |\n|---|---|---|---|---|\n| Cart | Holds the cart. | R1 | approved | - |\n| Pay | Charges the card. | R1 | approved | - |\n';
const SVG = (block: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><g data-block="${block}"><rect width="1" height="1"/></g></svg>\n`;
const SITE = 'mycompany.atlassian.net';
const FORM = { target: 'confluence', auto: false, confluence: { site: `https://${SITE}/wiki/spaces/PHASE/overview`, space: 'PHASE', parentId: `https://${SITE}/wiki/spaces/PHASE/pages/424242/Architecture`, title: 'Shop architecture', jiraProject: '', label: '' } };

let root: string;
const makeProject = () => {
  const r = mkdtempSync(join(tmpdir(), 'doppel-pubrev-'));
  mkdirSync(join(r, 'architecture', 'shop'), { recursive: true });
  writeFileSync(join(r, 'architecture', 'shop.md'), SHOP);
  writeFileSync(join(r, 'architecture', 'shop', 'checkout.md'), CHECKOUT);
  return r;
};
beforeEach(() => { root = makeProject(); });
afterEach(() => rmSync(root, { recursive: true, force: true }));
const settingsPath = () => join(root, '.doppel', 'publish.json');

type Answer = { status?: number; stdout?: string; stderr?: string; error?: NodeJS.ErrnoException };
/** A twg that answers from a script; every call is kept. */
function fakeTwg(answers: (args: string[]) => Answer, site = SITE) {
  const calls: string[][] = [];
  const spawn = (_bin: string, args: string[]) => { calls.push(args); const a = answers(args); return { status: a.status ?? 0, stdout: a.stdout ?? '{}', stderr: a.stderr ?? '', error: a.error }; };
  return { calls, run: twgRunner(site, { spawn }) };
}
/** A twg with a space and no pages yet: creates get ids 101, 102, …, each reply with version 1. */
function freshSpace() {
  let id = 100;
  return fakeTwg((a) => (a[2] === 'create' ? { stdout: JSON.stringify({ data: { id: String(++id), version: { number: 1 } } }) } : a[1] === 'search' ? { stdout: '{"data":{"items":[]}}' } : {}));
}
const writes = (calls: string[][]) => calls.filter((c) => c[2] === 'create' || c[2] === 'update' || c[2] === 'labels');

describe('publish settings, saved from the dialog', () => {
  it('are saved through the rules and read back: a site link cut to its host, a page link to its id, empty optional fields left out', () => {
    const r = savePublishSettings(root, FORM);
    expect(r.error).toBeUndefined();
    const file = JSON.parse(readFileSync(settingsPath(), 'utf8'));
    expect(file).toEqual({ target: 'confluence', auto: false, confluence: { site: SITE, space: 'PHASE', parentId: '424242', title: 'Shop architecture', label: 'phase-advisor-architecture' } });
    expect(readPublishSettings(root).settings).toEqual(file);
    // Saved again with auto on: the same file but for it.
    savePublishSettings(root, { ...FORM, auto: true });
    expect(readPublishSettings(root).settings.auto).toBe(true);
  });

  it.each([
    [{ ...FORM, confluence: { ...FORM.confluence, title: 'ATATT3xFfGF0abcdefghijklmnop' } }, 'title', /looks like a secret/],
    [{ ...FORM, confluence: { ...FORM.confluence, site: `https://me:hunter2@${SITE}` } }, 'site', /looks like a secret/],
    [{ ...FORM, confluence: { ...FORM.confluence, apiToken: 'x' } }, 'file', /"confluence.apiToken" is not a setting/],
    [{ ...FORM, password: 'x' }, 'file', /may not hold "password"/],
    [{ ...FORM, confluence: { ...FORM.confluence, parentId: 'https://othercorp.atlassian.net/wiki/spaces/X/pages/1/Y' } }, 'parentId', /othercorp\.atlassian\.net, not mycompany/],
    [{ ...FORM, confluence: { ...FORM.confluence, space: '' } }, 'space', /"confluence.space" is required/],
    [{ ...FORM, confluence: { ...FORM.confluence, jiraProject: 'pa' } }, 'jiraProject', /Jira project key/],
  ])('refuse %j, naming the field, and write nothing', (form, field, why) => {
    const r = savePublishSettings(root, form);
    expect(r.error).toMatch(why);
    expect(r.field).toBe(field);
    expect(existsSync(settingsPath())).toBe(false);
  });

  it('read where to publish from one link: the space\'s, or a page\'s to publish under', () => {
    expect(whereOf(`https://${SITE}/wiki/spaces/BE/overview?homepageId=14090539`)).toEqual({ site: SITE, space: 'BE' });
    expect(whereOf(`https://${SITE}/wiki/spaces/BE/pages/123/Software+design`)).toEqual({ site: SITE, space: 'BE', parentId: '123' });
    expect(whereOf(`${SITE}/wiki/spaces/~5f1a/pages/edit-v2/77`)).toEqual({ site: SITE, space: '~5f1a', parentId: '77' });
    for (const bad of ['', 'the architecture space', `https://${SITE}/wiki/x/AbCd`]) expect(whereOf(bad)).toMatchObject({ field: 'where', error: expect.stringMatching(/address bar/) });
    expect(whereLink({ site: SITE, space: 'BE', parentId: '123' })).toBe(`https://${SITE}/wiki/spaces/BE/pages/123`);
    expect(whereLink({ site: SITE, space: 'BE' })).toBe(`https://${SITE}/wiki/spaces/BE`);
    // Saved from the link: the same file as from the three fields
    const r = savePublishSettings(root, { target: 'confluence', auto: false, confluence: { where: `https://${SITE}/wiki/spaces/PHASE/pages/424242/Architecture`, title: 'Shop architecture', jiraProject: 'PA', label: '' } });
    expect(r.error).toBeUndefined();
    expect(JSON.parse(readFileSync(settingsPath(), 'utf8')).confluence).toEqual({ site: SITE, space: 'PHASE', parentId: '424242', title: 'Shop architecture', jiraProject: 'PA', label: 'phase-advisor-architecture' });
    const bad = savePublishSettings(root, { target: 'confluence', auto: false, confluence: { where: 'nowhere', title: 'x' } });
    expect(bad.field).toBe('where');
  });

  it('read a page id from a link, a ?pageId= link or the bare id', () => {
    expect(pageIdOf(`https://${SITE}/wiki/spaces/PHASE/pages/123/Title`, SITE)).toEqual({ id: '123' });
    expect(pageIdOf(`https://${SITE}/wiki/pages/viewpage.action?pageId=456`, SITE)).toEqual({ id: '456' });
    expect(pageIdOf(' 789 ', SITE)).toEqual({ id: '789' });
    expect(pageIdOf('', SITE)).toEqual({ id: undefined });
    expect(pageIdOf('the architecture page', SITE).field).toBe('parentId');
  });
});

describe('Check connection', () => {
  const settings = { target: 'confluence', auto: false, confluence: { site: SITE, space: 'PHASE', title: 'Shop architecture', label: 'phase-advisor-architecture' } };
  it.each([
    ['missing', { status: 1, error: Object.assign(new Error('spawn twg ENOENT'), { code: 'ENOENT' }) }, /twg is not installed/],
    ['login', { status: 1, stderr: 'Error: 401 Unauthorized. Run twg login.' }, /twg is not logged in to mycompany\.atlassian\.net: run twg login in a terminal, then check again/],
    ['foreign', { stdout: '{"data":{"url":"https://othercorp.atlassian.net/wiki/spaces/PHASE"}}' }, /twg answered from othercorp\.atlassian\.net, not mycompany.*Nothing was sent\./],
    ['space', { status: 1, stderr: 'Error: space PHASE not found' }, /Space PHASE cannot be read on mycompany\.atlassian\.net: Error: space PHASE not found/],
    ['ready', { stdout: '{"data":{"key":"PHASE"}}' }, /^Ready: mycompany\.atlassian\.net, space PHASE\.$/],
  ] as Array<[string, Answer, RegExp]>)('says %s', (state, answer, message) => {
    const t = fakeTwg(() => answer);
    const r = checkConnection(settings, t.run);
    expect(r.state).toBe(state);
    expect(r.message).toMatch(message);
    if (state === 'missing') expect(r.link).toMatch(/^https:\/\/developer\.atlassian\.com\//);
    // One read, to the saved site, without --yes; never login or consent.
    expect(t.calls).toHaveLength(1);
    expect(t.calls[0]!.slice(0, 3)).toEqual(['confluence', 'space', 'get']);
    expect(t.calls[0]!.join(' ')).toContain(`--site ${SITE}`);
    expect(t.calls[0]).not.toContain('--yes');
    expect(t.calls.flat().some((a) => a === 'login' || a === 'consent')).toBe(false);
  });
});

describe('preview', () => {
  beforeEach(() => {
    savePublishSettings(root, FORM);
    writeExport(root, [{ id: 'shop', svg: SVG('checkout') }, { id: 'shop/checkout', svg: SVG('cart') }]);
  });
  const preview = (skip: string[] = []) => runPublish(root, { dryRun: true, skip });
  const dir = () => join(root, '.doppel', 'export', 'publish-preview');

  it('lists every page as new before the first publish, and sends nothing', async () => {
    const r = await preview();
    expect(r.ok).toBe(true);
    expect(r.pages.map((p: { title: string; state: string }) => [p.title, p.state])).toEqual([
      ['Shop architecture', 'new'], ['Shop architecture · shop', 'new'], ['Shop architecture · shop/checkout', 'new'],
    ]);
    expect(existsSync(join(dir(), 'parent.html'))).toBe(true);
    expect(existsSync(join(dir(), 'shop__checkout.html'))).toBe(true);
    expect(readPublishLog(root)).toEqual([]);
  });

  it('skips a view waiting on its proposals, and leaves no page of it from an earlier preview', async () => {
    await preview();
    const r = await preview(['shop/checkout']);
    expect(r.pages.map((p: { view: string | null; state: string }) => [p.view, p.state])).toEqual([[null, 'new'], ['shop', 'new'], ['shop/checkout', 'skipped']]);
    expect(existsSync(join(dir(), 'shop__checkout.html'))).toBe(false);
    expect(r.message).toMatch(/2 pages written .*1 skipped/);
  });

  it('says unchanged after a publish, and changed when a view changed since', async () => {
    const t = freshSpace();
    expect((await runPublish(root, { runner: () => t.run })).ok).toBe(true);
    expect((await preview()).pages.every((p: { state: string }) => p.state === 'unchanged')).toBe(true);
    writeFileSync(join(root, 'architecture', 'shop', 'checkout.md'), CHECKOUT.replace('|totals|', '|sends totals|'));
    writeExport(root, [{ id: 'shop/checkout', svg: SVG('cart') }]);
    expect((await preview()).pages.map((p: { view: string | null; state: string }) => [p.view, p.state])).toEqual([[null, 'changed'], ['shop', 'unchanged'], ['shop/checkout', 'changed']]);
  });
});

describe('publishing, and its log', () => {
  beforeEach(() => {
    savePublishSettings(root, FORM);
    writeExport(root, [{ id: 'shop', svg: SVG('checkout') }, { id: 'shop/checkout', svg: SVG('cart') }]);
  });

  it('reports each page as it goes, and records time, site, space, and each page with its id and version', async () => {
    const t = freshSpace();
    const events: Array<Record<string, unknown>> = [];
    const r = await runPublish(root, { runner: () => t.run, trigger: 'manual', onEvent: (e: Record<string, unknown>) => events.push(e) });
    expect(r.ok).toBe(true);
    expect(events.map((e) => `${e.type}${e.state ? `:${e.state}` : ''}`)).toEqual(['start', 'page:writing', 'page:created', 'page:writing', 'page:created', 'page:writing', 'page:created', 'done']);
    expect(events[2]).toMatchObject({ title: 'Shop architecture', id: '101', version: 1, url: `https://${SITE}/wiki/pages/viewpage.action?pageId=101` });
    const [entry] = readPublishLog(root);
    expect(entry).toMatchObject({ trigger: 'manual', ok: true, site: SITE, space: 'PHASE' });
    expect(entry.pages.map((p: { id: string; version: number }) => [p.id, p.version])).toEqual([['101', 1], ['102', 1], ['103', 1]]);
    // Only what the log is for: no body, no snapshot token, nothing else from twg's replies.
    expect(Object.keys(entry.pages[0]).sort()).toEqual(['hash', 'id', 'title', 'version', 'view']);
    expect(readFileSync(join(root, '.doppel', 'publish-log.json'), 'utf8')).not.toMatch(/<p>|data-block|snapshot/);
  });

  it('sends nothing when twg answers from another site', async () => {
    const t = fakeTwg(() => ({ stdout: '{"data":{"url":"https://othercorp.atlassian.net/wiki/x"}}' }));
    const r = await runPublish(root, { runner: () => t.run });
    expect(r.ok).toBe(false);
    expect(r.code).toBe('foreign');
    expect(writes(t.calls)).toEqual([]);
    expect(readPublishLog(root)[0]).toMatchObject({ ok: false, reason: expect.stringMatching(/othercorp/) });
  });

  it('runs one publish at a time', async () => {
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    const emitted: Array<Record<string, unknown>> = [];
    const jobs = publishJobs({ emit: (e: Record<string, unknown>) => emitted.push(e), launch: () => held });
    expect(jobs.start(root)).toEqual({ started: true });
    expect(jobs.running).toBe(true);
    expect(jobs.start(root)).toEqual({ busy: true });
    release();
    await held; await new Promise((r) => setTimeout(r, 0));
    expect(jobs.running).toBe(false);
    expect(emitted.at(-1)).toEqual({ type: 'publish-status' });
  });
});

describe('the review server', () => {
  const PACKAGE_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  let server: ViteDevServer;
  let base: string;
  let twg = freshSpace();
  const events: Array<Record<string, unknown>> = [];
  let project: string;

  beforeAll(async () => {
    project = makeProject();
    server = await createServer({
      configFile: false, root: PACKAGE_DIR, logLevel: 'silent',
      server: { host: '127.0.0.1', port: 0, strictPort: false, open: false, hmr: false, watch: null },
      plugins: [doppelDevApi(project, {
        autoOpen: false, toRunningCli: null, clis: null,
        publishRunner: () => twg.run,
        publishLaunch: (r: string, o: { trigger: string; skip: string[]; onEvent: (e: Record<string, unknown>) => void }) =>
          runPublish(r, { ...o, runner: () => twg.run, onEvent: (e: Record<string, unknown>) => { events.push(e); o.onEvent(e); } }),
      })],
    });
    await server.listen();
    const addr = server.httpServer!.address() as { port: number };
    base = `http://127.0.0.1:${addr.port}`;
  }, 60_000);
  afterAll(async () => { await server?.close(); rmSync(project, { recursive: true, force: true }); });

  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const until = async (ok: () => boolean) => { for (let i = 0; i < 100 && !ok(); i++) await new Promise((r) => setTimeout(r, 20)); };

  it('saves the settings and gives a refusal with its field', async () => {
    let r = await (await post('/api/publish/settings', { settings: { ...FORM, confluence: { ...FORM.confluence, label: 'Bad Label' } } })).json();
    expect(r).toMatchObject({ ok: false, field: 'label', error: expect.stringMatching(/a label: lower-case/) });
    r = await (await post('/api/publish/settings', { settings: { ...FORM, auto: true } })).json();
    expect(r.ok).toBe(true);
    const got = await (await fetch(`${base}/api/publish/settings`)).json();
    expect(got.settings.confluence).toMatchObject({ site: SITE, parentId: '424242' });
    expect(got.where).toBe(`https://${SITE}/wiki/spaces/PHASE/pages/424242`);
  });

  it('says what a pasted link means, writing nothing', async () => {
    const ok = await (await fetch(`${base}/api/publish/where?link=${encodeURIComponent(`https://${SITE}/wiki/spaces/BE/overview`)}`)).json();
    expect(ok).toEqual({ ok: true, site: SITE, space: 'BE' });
    const bad = await (await fetch(`${base}/api/publish/where?link=nowhere`)).json();
    expect(bad).toMatchObject({ ok: true, field: 'where', error: expect.stringMatching(/address bar/) });
  });

  it('refuses a request from another site\'s page', async () => {
    const res = await post('/api/publish', {}, { Origin: 'https://evil.example' });
    expect(res.status).toBe(403);
    const check = await post('/api/publish/check', {}, { Origin: 'https://evil.example' });
    expect(check.status).toBe(403);
  });

  it('checks the connection on the saved settings', async () => {
    const r = await (await post('/api/publish/check', {})).json();
    expect(r).toMatchObject({ ok: true, state: 'ready' });
  });

  it('publishes after an approval when auto is on, and says so in the status', async () => {
    events.length = 0;
    twg = freshSpace();
    const r = await (await post('/api/export', { views: [{ id: 'shop', svg: SVG('checkout') }], reason: 'approve' })).json();
    expect(r).toMatchObject({ ok: true, publishing: true });
    await until(() => events.some((e) => e.type === 'done'));
    expect(events.at(-1)).toMatchObject({ type: 'done', ok: true, trigger: 'approve' });
    expect(writes(twg.calls).length).toBeGreaterThan(0);
    const s = await (await fetch(`${base}/api/publish/status`)).json();
    expect(s).toMatchObject({ setUp: true, auto: true, running: false, publishedSinceApproval: true, lastGood: { version: 1, trigger: 'approve' } });
  });

  it('when that publish fails, ends with the reason for the notice, and the export and approval stand', async () => {
    events.length = 0;
    twg = fakeTwg(() => ({ status: 1, stderr: 'Error: 401 Unauthorized' }));
    const r = await (await post('/api/export', { views: [{ id: 'shop', svg: SVG('checkout') }], reason: 'approve' })).json();
    expect(r).toMatchObject({ ok: true, written: ['shop'], publishing: true });
    await until(() => events.some((e) => e.type === 'done'));
    expect(events.at(-1)).toMatchObject({ type: 'done', ok: false, trigger: 'approve', code: 'login', message: expect.stringMatching(/not logged in to mycompany\.atlassian\.net/) });
    expect(existsSync(join(project, '.doppel', 'export', 'shop.svg'))).toBe(true);
    const s = await (await fetch(`${base}/api/publish/status`)).json();
    expect(s.last).toMatchObject({ ok: false, trigger: 'approve', reason: expect.stringMatching(/not logged in/) });
    expect(writes(twg.calls)).toEqual([]);
  });

  it('starts a publish from the dialog, leaving a skipped view\'s page as it is', async () => {
    twg = freshSpace();
    events.length = 0;
    const first = await post('/api/publish', { skip: ['shop/checkout'] });
    expect(first.status).toBe(200);
    await until(() => events.some((e) => e.type === 'done'));
    expect(events.filter((e) => e.type === 'page' && e.state !== 'writing').map((e) => e.view)).toEqual([null, 'shop']);
  });
});
