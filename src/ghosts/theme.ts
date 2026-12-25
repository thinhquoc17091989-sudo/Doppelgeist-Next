/** Day and night (public/theme.js decides before the page is drawn), and the button that changes it. */
import { button } from './common';

declare global { interface Window { doppelTheme?: { set: (t: 'day' | 'night') => void; place: (n: number) => void } } }
export const isDay = (): boolean => document.documentElement.dataset.theme === 'day';
const SUN = 'M12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M4.900 4.900l1.800 1.800M17.300 17.300l1.800 1.800M4.900 19.100l1.800-1.800M17.300 6.700l1.800-1.800', MOON = 'M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z';
/** Offers the other one. */
export function themeButton(): HTMLButtonElement {
  const b = button('', () => window.doppelTheme?.set(isDay() ? 'night' : 'day'), 'theme'), NS = 'http://www.w3.org/2000/svg';
  const draw = (): void => { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', isDay() ? MOON : SUN); s.append(p); b.replaceChildren(s, isDay() ? 'Night' : 'Day'); b.title = `Change every page to ${isDay() ? 'night' : 'day'}. Until you choose, it follows the clock.`; };
  draw(); window.addEventListener('doppel-theme', draw); return b;
}
