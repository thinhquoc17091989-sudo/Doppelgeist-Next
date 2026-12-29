/**
 * The right half of a session on full screen, in tabs: your notes first, then each file and diagram you opened from
 * the chat. A diagram is drawn by Doppelgeist's own page in a frame (`index.html?show=1`), with its layout engine.
 */
import { ago, button, el } from './common';
import { keyOfDrawing, kindOf, titleOf, type Drawing } from './diagram';
import type { Output } from './made';
import type { Panel } from './note';
import { blocks, words, type Draws, type Opens } from './words';

type Tab = { file: string; name: string } | { d: Drawing };
type Kept = { tabs: Tab[]; on: string; last: string };
type Drawn = { drawable?: boolean; boxes?: number; crossings?: number; big?: string[] };
export type Beside = {
  root: HTMLElement;
  /** The session on full screen now: what it made, and what it has said once that is read. */
  show: (id: string, outputs: Output[], said?: string[]) => void;
  close: () => void;
  file: (o: Output) => void;
  diagram: (d: Drawing) => void;
  /** From the notes to what you were reading, and back. */
  flip: () => void;
};

const KEEP = 'doppelgeist.beside';
export const keyOfTab = (t: Tab): string => ('file' in t ? `f:${t.file}` : `d:${keyOfDrawing(t.d.text)}`);
/** The diagrams in what was said, each named by its own title or the heading above it. */
export const drawingsIn = (said: string): Drawing[] => {
  let heading = '';
  return blocks(said).flatMap((b) => { if (b.is === 'h') heading = b.text; return b.is === 'code' && b.lang === 'mermaid' ? [{ title: titleOf(b.text, heading), text: b.text }] : []; });
};

/** The drawing as a PNG, for a note. */
async function png(svg: string): Promise<Blob> {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; // not a blob address: that would taint the canvas for Mermaid's labels
  await img.decode(); const k = Math.min(2, 2000 / Math.max(img.width, img.height, 1)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((done, not) => c.toBlob((b) => (b ? done(b) : not(new Error('no picture'))), 'image/png'));
}

export function beside(o: { pad: Panel; write: (id: string, text: string) => void; say: (text: string) => void; open: (id: string, file: string) => void; opens: (id: string) => Opens; draws: (id: string) => Draws }): Beside {
  const root = el('section', 'beside'), bar = el('div', 'rtabs'), body = el('div', 'views'); bar.role = 'tablist'; root.setAttribute('aria-label', 'Notes and what you are reading'); body.append(o.pad.root); root.append(bar, body);
  let id = '', outputs: Output[] = [], kept: Kept = { tabs: [], on: '', last: '' }, drawn = '';
  const views = new Map<string, { root: HTMLElement; update?: () => void }>(), seen = new Map<string, Set<string>>(), dots = new Set<string>();
  const all = (): Record<string, Kept> => { try { return JSON.parse(sessionStorage.getItem(KEEP) ?? '{}') as Record<string, Kept>; } catch { return {}; } };
  const keep = (): void => { try { sessionStorage.setItem(KEEP, JSON.stringify({ ...all(), [id]: kept })); } catch { /* full: the tabs are not kept over a reload */ } };

  /* A frame says it is ready, how its drawing stands, or hands over a picture of it */
  const frames = new Map<Window, (m: Drawn & { doppel: string; svg?: string }) => void>();
  window.addEventListener('message', (e) => { if (e.origin !== location.origin) return; const to = e.source && frames.get(e.source as Window); if (to) to(e.data as Drawn & { doppel: string }); });

  function fileView(tab: { file: string; name: string }): { root: HTMLElement; update: () => void } {
    const when = el('span', 'muted'), paper = el('div', 'paper'), at = id; let read = -1; paper.tabIndex = 0; paper.append(el('p', 'hint', 'Loading…'));
    const root = el('div', 'view', el('div', 'viewbar', el('b', '', tab.name), when, el('span', 'end', button('Write about it', () => o.write(id, `About ${tab.file}: `), 'flat'), button('Open in VS Code', () => o.open(at, tab.file)))), paper);
    const update = (): void => {
      const out = outputs.find((x) => x.file === tab.file); when.textContent = out ? `changed ${ago(out.at)}` : '';
      if (read >= 0 && (!out || out.at === read)) return; read = out?.at ?? 0;
      void fetch(`api/ghosts/view/${at}/${tab.file.split('/').map(encodeURIComponent).join('/')}?${read}`).then(async (r) => {
        if (!r.ok) throw r; const y = paper.scrollTop; paper.replaceChildren(words((await r.text()).slice(0, 1e6), o.opens(at), o.draws(at))); paper.scrollTop = y;
      }).catch(() => { read = -1; paper.replaceChildren(el('p', 'hint', 'It could not be read.')); });
    };
    return { root, update };
  }
  function diagramView(d: Drawing): { root: HTMLElement } {
    const frame = el('iframe') as HTMLIFrameElement, chip = el('span', 'rchip'), foot = el('div', 'viewfoot'), code = el('pre', 'source', d.text), root = el('div', 'view'), at = id; let written = false, ready = false;
    frame.title = d.title; code.hidden = true; chip.hidden = true;
    const to = (m: object): void => frame.contentWindow?.postMessage(m, location.origin);
    const asWritten = button('As written', () => { written = !written; asWritten.textContent = written ? 'Laid out' : 'As written'; to({ doppel: 'written', on: written }); code.hidden = true; frame.hidden = false; showCode.textContent = 'Code'; }, 'flat');
    const showCode = button('Code', () => { code.hidden = !code.hidden; frame.hidden = !code.hidden; showCode.textContent = code.hidden ? 'Code' : 'Drawing'; }, 'flat');
    const picture = button('Add to note', () => { if (ready) to({ doppel: 'picture' }); });
    root.append(el('div', 'viewbar', el('b', '', d.title), chip, el('span', 'end', asWritten, showCode, picture)), frame, code, foot);
    frame.addEventListener('load', () => {
      if (!frame.contentWindow) return;
      frames.set(frame.contentWindow, (m) => {
        if (m.doppel === 'ready') to({ doppel: 'draw', text: d.text, kind: kindOf(d.text) });
        else if (m.doppel === 'flip') flip();
        else if (m.doppel === 'picture' && m.svg) void png(m.svg).then((b) => { o.pad.picture(d.title, b); if (kept.on) dots.add(''); draw(true); }).catch(() => o.say('The picture could not be made. Copy the code instead.'));
        else if (m.doppel === 'drawn') {
          ready = true; asWritten.hidden = !m.drawable;
          const big = m.big ?? []; chip.hidden = !m.drawable || (!big.length && !m.boxes); chip.textContent = big.length ? '⚠ Hard to read at this size' : '✓ Layout checked'; chip.classList.toggle('warn', !!big.length);
          const says = !m.drawable ? 'Drawn by Mermaid itself: Doppelgeist has no layout for this kind.' : big.length ? big[0]! : m.boxes ? `${m.boxes} boxes · ${m.crossings ? `${m.crossings} crossing line${m.crossings === 1 ? '' : 's'}` : 'no crossing lines'}` : 'Laid out by Doppelgeist.';
          const ask = big.length ? button('Ask Claude to split it', () => o.write(at, `The diagram “${d.title}” is too big to read: ${big[0]} Please split it into smaller Mermaid diagrams.`), 'main') : button('Ask to change it', () => o.write(at, `In the diagram “${d.title}”: `));
          foot.replaceChildren(el('span', '', says), el('span', 'end', ask));
        }
      });
    });
    frame.src = 'index.html?show=1';
    return { root };
  }

  function draw(tabsOnly = false): void {
    const now = JSON.stringify([id, kept.tabs.map(keyOfTab), kept.on, [...dots]]);
    if (now !== drawn) {
      drawn = now;
      const tab = (key: string, name: string): HTMLElement => {
        const b = button('', () => go(key), 'rtab'); b.append(el('span', '', name)); b.title = name; b.role = 'tab'; b.dataset.k = `tab ${key}`; b.setAttribute('aria-selected', String(kept.on === key)); if (dots.has(key)) b.append(el('i', 'dot'));
        if (!key) return b; const x = button('✕', () => shut(key), 'shut'); x.title = `Close ${name}`; x.ariaLabel = `Close ${name}`; return el('span', kept.on === key ? 'rone on' : 'rone', b, x);
      };
      const hint = el('span', 'hint', el('kbd', '', 'Ctrl'), ' ', el('kbd', '', '`'), ' notes ⇄ reading');
      bar.replaceChildren(tab('', '✎ Notes'), ...kept.tabs.map((t) => tab(keyOfTab(t), 'file' in t ? `📄 ${t.name}` : `⧉ ${t.d.title}`)), ...(kept.tabs.length && kept.tabs.length < 3 ? [hint] : [])); // more tabs need the room
    }
    if (tabsOnly) return;
    o.pad.root.hidden = !!kept.on;
    const t = kept.tabs.find((x) => keyOfTab(x) === kept.on);
    if (t && !views.has(kept.on)) { const v = 'file' in t ? fileView(t) : diagramView(t.d); views.set(kept.on, v); body.append(v.root); } // Made when first looked at: a drawing needs its size
    for (const [key, v] of views) v.root.hidden = key !== kept.on;
    views.get(kept.on)?.update?.();
  }
  function go(key: string): void { kept.on = key; if (key) kept.last = key; dots.delete(key); keep(); draw(); }
  function drop(key: string): void { views.get(key)?.root.remove(); views.delete(key); for (const w of frames.keys()) if ((w as Window & { closed: boolean }).closed) frames.delete(w); }
  function shut(key: string): void { kept.tabs = kept.tabs.filter((t) => keyOfTab(t) !== key); drop(key); dots.delete(key); if (kept.on === key) kept.on = ''; if (kept.last === key) kept.last = ''; keep(); draw(); }
  /** `quiet`: you are writing a note, so it only says that it is there. */
  function add(t: Tab, quiet = false): void {
    const key = keyOfTab(t); if (!kept.tabs.some((x) => keyOfTab(x) === key)) kept.tabs = [...kept.tabs, t].slice(-6);
    for (const k of [...views.keys()]) if (!kept.tabs.some((x) => keyOfTab(x) === k)) drop(k);
    if (quiet) { dots.add(key); kept.last = key; keep(); draw(); } else go(key);
  }
  function flip(): void { if (!id) return; const back = kept.tabs.some((t) => keyOfTab(t) === kept.last) ? kept.last : kept.tabs.length ? keyOfTab(kept.tabs.at(-1)!) : ''; go(kept.on ? '' : back); }

  return {
    root, flip,
    show(session, made, said) {
      if (session !== id) { id = session; for (const k of [...views.keys()]) drop(k); dots.clear(); kept = all()[id] ?? { tabs: [], on: '', last: '' }; drawn = ''; }
      outputs = made;
      if (said) {
        const found = said.flatMap(drawingsIn), had = seen.get(id);
        if (!had) seen.set(id, new Set(found.map((d) => keyOfDrawing(d.text))));
        else {
          const fresh = found.filter((d) => !had.has(keyOfDrawing(d.text))); for (const d of fresh) had.add(keyOfDrawing(d.text));
          const last = fresh.at(-1); if (last) { add({ d: last }, o.pad.root.contains(document.activeElement)); return; } // It was asked for just now
        }
      }
      draw();
    },
    close() { if (!id) return; id = ''; for (const k of [...views.keys()]) drop(k); dots.clear(); drawn = ''; },
    file: (out) => { add({ file: out.file, name: out.name }); },
    diagram: (d) => { add({ d }); },
  };
}
