/** What stands on a page when nobody has a session yet: a sleeping ghost, one sentence, and the way to the first one. */
import { button, el } from './common';
import { portrait } from './sprite';

/** A folder a first session can start in. `last` is a project that has been quiet for a while. */
export type Place = { what: 'here' | 'last' | 'picked'; name: string; since?: number };
export type First = { ok: boolean; hint?: string; claude: boolean; places: Place[]; note?: string };
export const askFirst = async (): Promise<First | null> => { try { const a = await (await fetch('api/ghosts/first')).json() as First; return a.ok ? a : null; } catch { return null; } };
const GET = 'https://marketplace.visualstudio.com/items?itemName=anthropic.claude-code';

/** The buttons: the best place first, or any other folder. Without Claude Code there is only the way to get it. */
export function ways(f: First, go: (what: Place['what']) => void, say: (text: string) => void): HTMLElement {
  if (!f.claude) { const a = el('a', 'button main', 'Get Claude Code') as HTMLAnchorElement; a.href = GET; a.target = '_blank'; a.rel = 'noopener'; return el('div', 'does', a); }
  const p = f.places[0], pick = async (): Promise<void> => {
    other.disabled = true; try { const a = await (await fetch('api/ghosts/first/pick', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json() as { ok: boolean; hint?: string; name?: string }; if (!a.ok) say(a.hint ?? 'That did not work.'); else if (a.name) go('picked'); } catch { say('Doppelgeist is not running any more. Open it again from VS Code.'); } finally { other.disabled = false; }
  }, other = button(p ? 'Another folder…' : 'Choose a folder…', () => void pick(), p ? '' : 'main');
  return el('div', 'does', ...(p ? [button(`${p.what === 'last' ? 'Wake' : 'Start in'} ${p.name}`, () => go(p.what), 'main')] : []), other);
}
/** The empty state of a page. It goes on to the first page, where the message is written. */
export function emptyStart(text: string): HTMLElement {
  const note = el('p', 'hot'), does = el('div'), ghost = portrait('lantern', 'rest'); note.setAttribute('role', 'status'); ghost.alt = '';
  void askFirst().then((f) => { if (f) does.replaceChildren(ways(f, (what) => { location.href = `ghosts.html?start=${what}`; }, (t) => { note.textContent = t; })); });
  return el('div', 'nobody', ghost, el('p', '', text), does, note);
}
