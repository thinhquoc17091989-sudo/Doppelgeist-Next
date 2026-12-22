import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain .mjs modules, no types
import { buildModel, mermaidOf, writeExport } from '../dev/export.mjs';
// @ts-expect-error
import { readPublishSettings } from '../publish/settings.mjs';
// @ts-expect-error
import { publish, PublishStop, redact, twgRunner } from '../publish/confluence.mjs';
// @ts-expect-error
import { runPublish } from '../bin/publish.mjs';

const SHOP = '# shop\n\n```mermaid\nflowchart TD\n  %% detail: shop/checkout\n  Checkout[Checkout]\n  Orders[Orders]\n  Checkout -->|place order| Orders\n```\n\n| Element | Responsibility | Requirements | Status | Code |\n|---|---|---|---|---|\n| Checkout | Takes payment. | R1 | approved | - |\n| Orders | Keeps orders. | R2 | approved | - |\n';
const CHECKOUT = '# shop/checkout\n\n```mermaid\nflowchart TD\n  Orders[Orders]\n  Cart[Cart]\n  Pay[Payment]\n  Cart -->|totals| Pay\n  Pay -->|order| Orders\n```\n\n| Element | Responsibility | Requirements | Status | Code |\n|---|---|---|---|---|\n| Orders | Keeps orders. | R2 | approved | - |\n| Cart | Holds the cart. | R1 | approved | - |\n| Pay | Charges the card. | R1 | approved | - |\n';
const SVG = (block: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><g data-block="${block}"><rect width="1" height="1"/></g></svg>\n`;

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'doppel-export-'));
  mkdirSync(join(root, 'architecture', 'shop'), { recursive: true });
  writeFileSync(join(root, 'architecture', 'shop.md'), SHOP);
  writeFileSync(join(root, 'architecture', 'shop', 'checkout.md'), CHECKOUT);
  writeFileSync(join(root, 'architecture', 'shop', 'cart.activity.md'), '# cart\n\n```mermaid\nflowchart TD\n  a --> b\n```\n');
  writeFileSync(join(root, 'trace.json'), JSON.stringify({ pay: { id: 'pay', req: ['R1'], codePath: 'src/pay.ts', testPath: 'test/pay.test.ts', hash: 'x' } }));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const settingsFile = (v: unknown) => { mkdirSync(join(root, '.doppel'), { recursive: true }); writeFileSync(join(root, '.doppel', 'publish.json'), JSON.stringify(v)); };
const CONF = { site: 'mycompany.atlassian.net', space: 'PHASE', title: 'Phase Advisor architecture', jiraProject: 'PA' };

describe('writing an export', () => {
  it('writes each view\'s SVG, Mermaid and sidecar, and model.json from the approved files on disk', () => {
    const r = writeExport(root, [{ id: 'shop/checkout', svg: SVG('cart'), boxes: { cart: { x: 1, y: 2, w: 3, h: 4 } }, drawn: { 'cart>pay': 'bus', 'x>y': 'sideways' } }]);
    expect(r).toMatchObject({ written: ['shop/checkout'], refused: [], views: 2 });
    const dir = join(root, '.doppel', 'export');
    expect(readFileSync(join(dir, 'shop', 'checkout.svg'), 'utf8')).toBe(SVG('cart'));
    expect(readFileSync(join(dir, 'shop', 'checkout.mmd'), 'utf8')).toContain('Cart -->|totals| Pay');
    expect(JSON.parse(readFileSync(join(dir, 'shop', 'checkout.view.json'), 'utf8'))).toEqual({ boxes: { cart: { x: 1, y: 2, w: 3, h: 4 } }, drawn: { 'cart>pay': 'bus' } });
    const m = JSON.parse(readFileSync(join(dir, 'model.json'), 'utf8'));
    expect(m.views.map((v: { id: string; svg: string | null }) => [v.id, v.svg])).toEqual([['shop', null], ['shop/checkout', 'shop/checkout.svg']]);
    // Behaviour views are not views of the design.
    expect(m.views.some((v: { id: string }) => v.id.includes('activity'))).toBe(false);
    // Block ids are the architecture's, the keys trace.json uses.
    const trace = JSON.parse(readFileSync(join(root, 'trace.json'), 'utf8'));
    for (const id of Object.keys(trace)) expect(m.blocks.some((b: { id: string }) => b.id === id)).toBe(true);
    expect(m.blocks.find((b: { id: string }) => b.id === 'pay')).toMatchObject({ code: ['src/pay.ts'], tests: ['test/pay.test.ts'] });
    expect(m.edges.find((e: { from: string }) => e.from === 'cart').drawn).toBe('bus');
  });

  it('refuses, writing nothing for it, a view that is not an approved diagram or an SVG that is not safe', () => {
    const r = writeExport(root, [
      { id: '../outside', svg: SVG('x') },
      { id: 'shop/cart.activity', svg: SVG('x') },
      { id: 'shop', svg: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>' },
      { id: 'shop', svg: '<svg xmlns="http://www.w3.org/2000/svg"><image href="https://e.com/a.png"/></svg>' },
    ]);
    expect(r.written).toEqual([]);
    expect(r.refused.map((x: { why: string }) => x.why)).toEqual(['not an approved diagram of this project', 'not an approved diagram of this project', 'it has a <script>', expect.stringMatching(/outside/)]);
    expect(existsSync(join(root, '.doppel', 'export', 'shop.svg'))).toBe(false);
  });

  it('builds the same model.json from the same files', () => {
    expect(JSON.stringify(buildModel(root))).toBe(JSON.stringify(buildModel(root)));
    expect(mermaidOf(SHOP)).toBe('flowchart TD\n  %% detail: shop/checkout\n  Checkout[Checkout]\n  Orders[Orders]\n  Checkout -->|place order| Orders\n');
  });
});

describe('publish settings', () => {
  it('are optional: no file, no publish', () => expect(readPublishSettings(root)).toEqual({ settings: null }));
  it('take the site, space, Jira key and titles, with the label by default', () => {
    settingsFile({ target: 'confluence', confluence: { ...CONF, site: 'https://MyCompany.atlassian.net/wiki/' } });
    expect(readPublishSettings(root).settings).toEqual({ target: 'confluence', auto: false, confluence: { ...CONF, label: 'phase-advisor-architecture' } });
  });
  it.each([
    [{ confluence: { ...CONF, token: 'abc' } }, /"confluence.token" is not a setting/],
    [{ confluence: CONF, apiKey: 'x' }, /may not hold "apiKey"/],
    [{ confluence: { ...CONF, title: 'ATATT3xFfGF0abcdefghijklmnop' } }, /looks like a secret/],
    [{ confluence: { ...CONF, site: 'https://me:pw@mycompany.atlassian.net' } }, /looks like a secret/],
    [{ confluence: { ...CONF, space: undefined } }, /"confluence.space" is required/],
    [{ confluence: { ...CONF, jiraProject: 'pa' } }, /Jira project key/],
    [{ target: 'sharepoint', confluence: CONF }, /unknown target/],
    [{ confluence: CONF, auto: 'yes' }, /"auto" must be true or false/],
  ])('refuse %j', (v, why) => { settingsFile(v); expect(readPublishSettings(root).error).toMatch(why); });
});

describe('publishing', () => {
  it('says what is missing, and never touches the export', async () => {
    expect((await runPublish(root)).lines[0]).toMatch(/not set up/);
    settingsFile({ confluence: CONF });
    expect((await runPublish(root)).lines[0]).toMatch(/export the architecture first/);
  });

  it('writes the pages it would send on a dry run, and sends nothing', async () => {
    settingsFile({ confluence: CONF });
    writeExport(root, [{ id: 'shop/checkout', svg: SVG('cart') }]);
    const r = await runPublish(root, { dryRun: true });
    expect(r.ok).toBe(true);
    const dir = join(root, '.doppel', 'export', 'publish-preview');
    const parent = readFileSync(join(dir, 'parent.html'), 'utf8');
    expect(parent).toContain('<code class="language-json">');
    expect(parent).toContain('Jira project: <code>PA</code>');
    const view = readFileSync(join(dir, 'shop__checkout.html'), 'utf8');
    expect(view).toContain('<td><strong>Cart</strong></td>');
    expect(view).toContain('<td>totals</td>');
    expect(view).toContain('<code class="language-xml">&lt;svg');
    expect(view).toContain('<code class="language-mermaid">');
  });

  /** A twg that answers from a script; every call is kept. */
  function fakeTwg(answers: (args: string[]) => { status?: number; stdout?: string; stderr?: string; error?: NodeJS.ErrnoException }) {
    const calls: string[][] = [];
    const spawn = (_bin: string, args: string[]) => { calls.push(args); const a = answers(args); return { status: a.status ?? 0, stdout: a.stdout ?? '{}', stderr: a.stderr ?? '', error: a.error }; };
    return { calls, run: twgRunner('mycompany.atlassian.net', { spawn }) };
  }
  const exp = () => { writeExport(root, [{ id: 'shop/checkout', svg: SVG('cart') }]); return { model: buildModel(root), svgOf: () => SVG('cart'), mermaidOf: () => 'flowchart TD' }; };
  const settings = { target: 'confluence', auto: false, confluence: { ...CONF, label: 'phase-advisor-architecture' } };

  it('creates the labelled parent page and a page per view the first time, every call to the settings\' site', async () => {
    let id = 100;
    const t = fakeTwg((a) => (a[2] === 'create' ? { stdout: JSON.stringify({ data: { id: String(++id), snapshotToken: 's' } }) } : a[1] === 'search' ? { stdout: '{"data":{"items":[]}}' } : {}));
    const r = await publish({ exp: exp(), settings, run: t.run });
    expect(r).toMatchObject({ pages: 3, parentId: '101' });
    expect(r.written.map((p: { state: string; url: string }) => [p.state, p.url])).toEqual([
      ['created', 'https://mycompany.atlassian.net/wiki/pages/viewpage.action?pageId=101'],
      ['created', 'https://mycompany.atlassian.net/wiki/pages/viewpage.action?pageId=102'],
      ['created', 'https://mycompany.atlassian.net/wiki/pages/viewpage.action?pageId=103'],
    ]);
    expect(t.calls.every((c) => c.slice(-4).join(' ') === '--site mycompany.atlassian.net --output json')).toBe(true);
    const creates = t.calls.filter((c) => c[2] === 'create');
    expect(creates.map((c) => c[c.indexOf('--title') + 1])).toEqual(['Phase Advisor architecture', 'Phase Advisor architecture · shop', 'Phase Advisor architecture · shop/checkout']);
    expect(creates[1]![creates[1]!.indexOf('--parent-id') + 1]).toBe('101');
    expect(t.calls.filter((c) => c[2] === 'labels').map((c) => c[c.indexOf('--label') + 1])).toEqual(['phase-advisor-architecture', 'pa', 'phase-advisor-architecture', 'phase-advisor-architecture']);
    const labelled = t.calls.filter((c) => c[2] === 'labels');
    expect(labelled[1]![labelled[1]!.indexOf('--id') + 1]).toBe('101'); // the Jira project key goes on the parent only
  });

  it('updates a page it finds as a new version, from its draft\'s snapshot', async () => {
    const t = fakeTwg((a) => {
      if (a[1] === 'search') { const title = /title="([^"]+)"/.exec(a[a.indexOf("--cql") + 1] ?? "")?.[1] ?? ""; return { stdout: JSON.stringify({ data: { items: [{ id: `p-${title.length}`, title }] } }) }; }
      if (a[2] === 'get') return { stdout: JSON.stringify({ data: { snapshotToken: `tok-${a[3]}` } }) };
      return {};
    });
    await publish({ exp: exp(), settings, run: t.run });
    const updates = t.calls.filter((c) => c[2] === 'update');
    expect(updates).toHaveLength(3);
    for (const u of updates) expect(u[u.indexOf('--snapshot-token') + 1]).toBe(`tok-${u[u.indexOf('--id') + 1]}`);
    expect(t.calls.some((c) => c[2] === 'create')).toBe(false);
    // a page published before the key was set gets it now
    expect(t.calls.filter((c) => c[2] === 'labels').map((c) => c[c.indexOf('--label') + 1])).toEqual(['pa']);
  });

  it('adds no project label when no Jira project key is set', async () => {
    let id = 100;
    const t = fakeTwg((a) => (a[2] === 'create' ? { stdout: JSON.stringify({ data: { id: String(++id), snapshotToken: 's' } }) } : a[1] === 'search' ? { stdout: '{"data":{"items":[]}}' } : {}));
    const { jiraProject: _none, ...noKey } = settings.confluence;
    await publish({ exp: exp(), settings: { ...settings, confluence: noKey }, run: t.run });
    expect(t.calls.filter((c) => c[2] === 'labels').map((c) => c[c.indexOf('--label') + 1])).toEqual(['phase-advisor-architecture', 'phase-advisor-architecture', 'phase-advisor-architecture']);
  });

  it('stops when twg is missing, not logged in, or answers from another site', async () => {
    const missing = fakeTwg(() => ({ status: 1, error: Object.assign(new Error('spawn twg ENOENT'), { code: 'ENOENT' }) }));
    await expect(publish({ exp: exp(), settings, run: missing.run })).rejects.toThrow(/twg is not installed/);
    const out = fakeTwg(() => ({ status: 1, stderr: 'Error: 401 Unauthorized: please run twg login' }));
    await expect(publish({ exp: exp(), settings, run: out.run })).rejects.toThrow(/not logged in to mycompany\.atlassian\.net/);
    const elsewhere = fakeTwg(() => ({ stdout: '{"data":{"url":"https://othercorp.atlassian.net/wiki/spaces/PHASE"}}' }));
    await expect(publish({ exp: exp(), settings, run: elsewhere.run })).rejects.toThrow(PublishStop);
    expect(elsewhere.calls).toHaveLength(1);
  });

  it('never shows what looks like a token', () => {
    expect(redact('failed: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc')).not.toMatch(/eyJhbGciOiJIUzI1NiJ9\.eyJzdWIi/);
  });
});
