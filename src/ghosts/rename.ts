/** A new name for a session: a small pencil beside its title, and a box to type in that the page's own updates leave alone. */
import { button, el, type Answer, type Session } from './common';

const PEN = 'M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19 4 20zM13.500 7l3.500 3.500';
function ask(s: Session, save: (name: string) => Promise<Answer>): void {
  const d = el('dialog', 'rename') as HTMLDialogElement, name = el('input') as HTMLInputElement, why = el('p', 'hot'), ok = el('button', 'main', 'Save') as HTMLButtonElement;
  name.value = s.title; name.maxLength = 100; name.ariaLabel = 'Name of this session'; why.role = 'alert'; why.hidden = true; ok.type = 'submit';
  const f = el('form', '', el('h1', '', 'Rename this session'), name, ...(s.live ? [el('p', '', 'If it is open in VS Code, its tab there may keep the old name until you open it again.')] : []), why, el('div', 'does', ok, button('Cancel', () => d.close()))) as HTMLFormElement;
  f.onsubmit = (e) => { e.preventDefault(); if (ok.disabled) return; ok.disabled = true; void save(name.value).then((a) => { ok.disabled = false; if (a.ok) { d.close(); return; } why.textContent = a.hint ?? 'That did not work.'; why.hidden = false; name.focus(); }); };
  d.ariaLabel = 'Rename this session'; d.append(f); d.onclose = () => { d.remove(); [...document.querySelectorAll<HTMLElement>('[data-k]')].find((x) => x.dataset.k === `name ${s.id}`)?.focus(); }; document.body.append(d); d.showModal(); name.select();
}
/** The pencil. `save` sends the name and shows the page again. */
export function pen(s: Session, save: (name: string) => Promise<Answer>): HTMLElement {
  const b = button('', () => ask(s, save), 'pen'), NS = 'http://www.w3.org/2000/svg', g = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); g.setAttribute('viewBox', '0 0 24 24'); g.setAttribute('aria-hidden', 'true'); p.setAttribute('d', PEN); g.append(p); b.append(g);
  b.dataset.k = `name ${s.id}`; b.title = 'Rename'; b.ariaLabel = `Rename ${s.title}`; return b;
}
