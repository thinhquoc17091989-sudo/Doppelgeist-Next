/**
 * `?show=1` in a frame: the page draws one diagram that came in a chat (src/ghosts/beside.ts). It is no project's
 * page then, so nothing it does may read or write one: every request to the server is answered here with "no".
 * Imported before anything else in main.ts, so this is in place when the rest starts.
 */
export const SHOWING = window.parent !== window && /[?&]show=1\b/.test(location.search);
if (SHOWING) {
  const real = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), location.href);
    return url.origin === location.origin && url.pathname.startsWith('/api/') ? Promise.resolve(new Response('{"ok":false}', { headers: { 'content-type': 'application/json' } })) : real(input, init);
  };
}
