/**
 * A chat beside the diagram with the session that drew this project's map, so the architecture can be talked over and
 * changed without leaving it. The button is in the canvas's top right corner; the chat itself is the Sessions page,
 * narrowed to that one session (watch.html?one=…). Claude only: a Kiro CLI is talked to in its own terminal.
 */
type Design = { ok?: boolean; key?: string; id?: string; claude?: boolean };
/** Whether it was open, and how wide you made it. */
const OPEN = 'doppel.chat', WIDE = 'doppel.chatw';
/** With less canvas than this left beside the chat, the chat takes the right panel's place. */
const CANVAS = 440;

export type ChatDock = { refresh: () => Promise<void>; follow: (id: string) => void };

export function chatDock(wrap: HTMLElement, o: { say: (text: string) => void; told: (id: string) => void }): ChatDock {
  let dock: HTMLElement | null = null, frame: HTMLIFrameElement | null = null, shown = '', opening = false;
  const button = document.createElement('button'), body = document.body;
  button.type = 'button'; button.id = 'btnChat'; button.hidden = true;
  button.title = 'Chat with the session of this architecture'; button.setAttribute('aria-label', button.title);
  button.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 5.5h16v10H10l-4.5 4v-4H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 9.5h8M8 12.5h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  wrap.append(button);

  const ask = async (): Promise<Design | null> => {
    try { const d = await (await fetch('api/ghosts/design')).json() as Design; return d.ok ? d : null; } catch { return null; }
  };
  const page = (one: string): string => `watch.html?one=${encodeURIComponent(one)}${new URLSearchParams(location.search).get('auto') === '1' ? '&auto=1' : ''}`;
  /** The canvas draws itself again for the room it has now. */
  const redraw = (): void => { window.dispatchEvent(new Event('resize')); };
  const fit = (want = Number(localStorage.getItem(WIDE)) || 420): void => {
    if (!dock) return;
    body.classList.remove('chatTakes');
    const wide = Math.round(Math.max(300, Math.min(want, window.innerWidth * 0.5)));
    body.style.setProperty('--chatw', `${wide}px`);
    body.classList.toggle('chatTakes', wrap.clientWidth - wide < CANVAS);
    body.classList.toggle('chatTight', wrap.clientWidth - wide < 760); // The legend would run under the zoom bar
  };

  const close = (): void => {
    if (!dock) return;
    dock.remove(); dock = frame = null; shown = '';
    body.classList.remove('chatOpen', 'chatTakes', 'chatTight'); body.style.removeProperty('--chatw');
    sessionStorage.removeItem(OPEN); redraw(); button.focus();
  };

  async function open(): Promise<void> {
    if (dock || opening) return;
    opening = true; const d = await ask(); opening = false;
    if (!d?.claude) { o.say(d ? 'This project is not set up for Claude yet, so there is no session to chat with.' : 'Doppelgeist is not running any more. Open it again from VS Code.'); return; }
    shown = d.id || `new:${d.key}`;
    dock = document.createElement('div'); dock.id = 'chatDock';
    const grip = document.createElement('div'); grip.className = 'chatGrip'; grip.title = 'Drag to make the chat wider or narrower';
    frame = document.createElement('iframe'); frame.title = 'Chat with the session of this architecture'; frame.allow = 'clipboard-read; clipboard-write'; frame.src = page(shown);
    grip.onpointerdown = (e) => {
      const right = wrap.getBoundingClientRect().right; let wide = 0; grip.setPointerCapture(e.pointerId);
      grip.onpointermove = (m) => { wide = right - m.clientX; fit(wide); };
      grip.onpointerup = () => { grip.onpointermove = grip.onpointerup = null; if (wide) localStorage.setItem(WIDE, String(Math.round(Math.max(300, wide)))); redraw(); };
    };
    dock.append(grip, frame); wrap.append(dock);
    body.classList.add('chatOpen'); sessionStorage.setItem(OPEN, '1'); fit(); redraw();
    if (d.id) o.told(d.id);
  }

  button.onclick = () => void open();
  window.addEventListener('resize', () => fit());
  window.addEventListener('message', (e) => {
    const m = e.data as { doppel?: string; close?: boolean; id?: unknown } | null;
    if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin || m?.doppel !== 'chat') return;
    if (m.close) close();
    else if (/^[\w-]{8,64}$/.test(String(m.id))) { shown = String(m.id); o.told(shown); } // The new session has begun
  });

  /** Offered where Claude is set up for the project; asked again when that may have changed. */
  async function refresh(): Promise<void> {
    const d = await ask(), can = !!d?.claude;
    button.hidden = !can; body.classList.toggle('hasChat', can);
    if (can && sessionStorage.getItem(OPEN)) await open();
  }
  return {
    refresh,
    /** A request of this page went to another session: the chat shows that one. */
    follow: (id) => { if (frame && id !== shown) { shown = id; frame.src = page(id); } },
  };
}
