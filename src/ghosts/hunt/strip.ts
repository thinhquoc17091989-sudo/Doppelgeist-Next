/** The Hunt as a strip under a chat in VS Code (extension/hunt.js frames this page). */
import { $, type Answer } from '../common';
import { createHunt } from './view';

const open = (): void => { if (parent === window) location.href = 'ghosts.html'; else parent.postMessage({ type: 'doppel.ghosts' }, '*'); };
const hunt = createHunt($('hunt'), { small: true, pick: open, dress: open, quest: open, say: () => undefined, changed: () => undefined });
async function poll(): Promise<void> {
  if (!document.hidden) { let a: Answer = { ok: false }; try { a = await (await fetch('api/ghosts')).json() as Answer; } catch { /* the server is gone */ } if (a.tools) hunt.take(a.tools); $('off').hidden = a.ok; }
  window.setTimeout(() => void poll(), 3000);
}
void poll();
