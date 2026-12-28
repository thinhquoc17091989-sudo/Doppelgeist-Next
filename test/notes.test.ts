/** The notes beside a session on full screen: where they are kept, and what of their HTML is shown. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain JavaScript without types
import { notePicture, notesAct } from '../dev/notes.mjs';
import { clean, fromReply } from '../src/ghosts/note-html';

describe('the notes on disk', () => {
  let dir = '';
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'notes-')); });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));
  const tools = [{ key: 'bike', folder: join(tmpdir(), 'Bike Share'), sessions: [{ id: 'one' }, { id: 'two' }] }];
  type A = { id?: string; of?: string; op: string; note?: object; rev?: number; picture?: object };
  const act = (a: A) => notesAct({ id: 'one', of: 'tool', ...a }, { tools, dir }), titles = (a: Partial<A> = {}) => act({ op: 'read', ...a }).notes.map((n: { title: string }) => n.title);
  const save = (id: string, html: string, rev?: number, more: Partial<A> = {}) => act({ op: 'save', note: { id, title: id, html }, rev, ...more });

  it('keeps them for the project, whichever of its sessions asks, and apart for one session', () => {
    expect(save('plan', '<p>a</p>')).toEqual({ rev: 1 }); save('mine', 'x', undefined, { of: 'session' });
    expect(titles({ id: 'two' })).toEqual(['plan']); expect(titles({ id: 'new:bike' })).toEqual(['plan']); expect(titles({ of: 'session' })).toEqual(['mine']); expect(titles({ id: 'two', of: 'session' })).toEqual([]);
    expect(act({ op: 'read', id: 'other' })).toEqual({ hint: 'That session is gone.' });
  });
  it('never writes over what another window saved: the later one is kept as a copy', () => {
    save('plan', 'first'); expect(save('plan', 'second', 1)).toEqual({ rev: 2 }); expect(save('plan', 'from the other window', 1)).toEqual({ copy: true });
    expect(act({ op: 'read' }).notes.map((n: { html: string }) => n.html)).toEqual(['second', 'from the other window']); expect(titles()).toEqual(['plan', 'plan (other copy)']);
  });
  it('moves one up, and deletes only the version you saw', () => {
    save('a', '1'); save('b', '2'); act({ op: 'up', note: { id: 'b' } }); expect(titles()).toEqual(['b', 'a']);
    expect(act({ op: 'remove', note: { id: 'a' }, rev: 7 }).hint).toMatch(/another window/); expect(act({ op: 'remove', note: { id: 'a' }, rev: 1 })).toEqual({}); expect(titles()).toEqual(['b']);
  });
  it('keeps a picture as a file of its own, and lets it go a day after no note names it', () => {
    const png = { type: 'image/png', data: Buffer.from('a picture').toString('base64') }, { name } = act({ op: 'picture', picture: png });
    expect(name).toMatch(/^[a-f0-9]{24}\.png$/); expect(notePicture(name, dir)).toEqual({ type: 'image/png', body: Buffer.from('a picture') }); expect(notePicture('../x.png', dir)).toBeNull();
    expect(act({ op: 'picture', picture: { type: 'text/html', data: 'PGI+' } }).hint).toBeDefined();
    const file = join(dir, 'pictures', name), old = new Date(Date.now() - 2 * 864e5); utimesSync(file, old, old);
    save('with', `<img data-p="${name}">`); save('b', '2'); act({ op: 'remove', note: { id: 'b' }, rev: 1 }); expect(existsSync(file)).toBe(true);
    act({ op: 'remove', note: { id: 'with' }, rev: 1 }); expect(existsSync(file)).toBe(false);
  });
  it('refuses what it cannot keep, and does not write over a file it cannot read', () => {
    expect(save('../x', 'a').hint).toBeDefined(); expect(save('long', 'x'.repeat(1e6 + 1)).hint).toMatch(/too long/);
    save('a', '1'); writeFileSync(join(dir, readdirSync(dir)[0]!), '{ half'); expect(() => save('b', '2')).toThrow(); expect(readdirSync(dir)).toHaveLength(1);
  });
});

describe('what of a note is shown', () => {
  it('keeps text, lists, to-dos and tables', () => {
    const html = '<h3>Plan</h3><p><b>a</b><br><i>b</i></p><ul class="check"><li class="done">x</li></ul><table><tr><th colspan="2">h</th></tr><tr><td>1 &lt; 2</td></tr></table>';
    expect(clean(html)).toBe(html); expect(clean('<h1>a</h1><strong>b</strong><em>c</em>')).toBe('<h3>a</h3><b>b</b><i>c</i>');
  });
  it.each([
    ['<img src=x onerror=alert(1)>', ''], ['<script>alert(1)</script>ok', 'ok'], ['<p onclick="x()" style="a:b" id="y">t</p>', '<p>t</p>'], ['<a href="javascript:alert(1)">go</a>', 'go'],
    ['<iframe srcdoc="<script>1</script>"></iframe>after', 'after'], ['<svg><script>1</script></svg>after', 'after'], ['<div title="><img onerror=a>">t</div>', '<div>t</div>'],
    ['<!--<img onerror=a>-->t', 't'], ['a < b > c', 'a &lt; b &gt; c'], ['<img src=x onerror=alert(1)', '&lt;img src=x onerror=alert(1)'], ['<b><i>open', '<b><i>open</i></b>'], ['</div></p>x', 'x'], ['<li class="done evil">x</li>', '<li>x</li>'],
  ])('%s', (given, shown) => expect(clean(given)).toBe(shown));
  it('shows only pictures that are kept here, at an address it builds itself', () => {
    const name = `${'a1'.repeat(12)}.png`, shown = `<img data-p="${name}" src="api/ghosts/notes/picture/${name}" alt="Picture">`;
    expect(clean(`<img data-p="${name}" src="https://example.com/x.png" onerror="x()">`)).toBe(shown); expect(clean(shown)).toBe(shown);
    expect(clean(`<img class="big" data-p="${name}">`)).toContain('class="big"'); expect(clean('<img data-p="../../x.png"><img src="https://example.com/t.gif">')).toBe('');
  });
  it('keeps the widths of the columns, and builds nothing else from what a table carries', () => {
    const shown = '<table data-cols="120,80" style="width: 200px;"><colgroup><col style="width: 120px;"><col style="width: 80px;"></colgroup><tr><td>a</td></tr></table>';
    expect(clean('<table data-cols="120,80" style="position:fixed"><colgroup><col style="width:9px" onload="x()"></colgroup><tr><td style="x">a</td></tr></table>')).toBe(shown); expect(clean(shown)).toBe(shown);
    expect(clean('<table data-cols="1px);x"><tr><td>a</td></tr></table>')).toBe('<table><tr><td>a</td></tr></table>');
  });
  it('turns a reply of a session into the same things', () => {
    expect(fromReply('## Ways\n\nTwo **bikes** and `one` <bill>.\n\n| Way | Work |\n|---|---|\n| Code | 3 days |\n\n- a\n- b\n\n1. c')).toBe('<h3>Ways</h3><p>Two <b>bikes</b> and <code>one</code> &lt;bill&gt;.</p><table><tr><th>Way</th><th>Work</th></tr><tr><td>Code</td><td>3 days</td></tr></table><ul><li>a</li><li>b</li><li>c</li></ul>');
  });
});
