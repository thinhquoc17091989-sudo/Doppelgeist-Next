import { expect, it } from 'vitest';
import type { Item } from '../src/ghosts/fold';
import { outputAt, withCards, type Output } from '../src/ghosts/made';

const o = (file: string, at = 5): Output => ({ file, name: file.split('/').at(-1)!, at, kind: 'page' }), a = o('docs/mock/a b.html'), b = o('docs/mock/b.html', 25), old = o('old.html', 1);
const x = (kind: Item['kind'], at: number, text = ''): Item => ({ kind, at, text });
it.each([['docs/mock/a%20b.html#top', a], ['C:\\w\\docs\\mock\\b.html', b], ['../mock/b.html', b], ['b.html:12', b], ['xb.html', undefined], ['https://x.example/docs/mock/b.html', undefined], ['', undefined], ['src/b.ts', undefined]])('%s', (p, is) => expect(outputAt(p, [a, b])).toBe(is));
it('puts the card under a message that names the file as code', () => {
  expect(withCards([x('said', 40, 'To compare, open `docs/mock/b.html`.'), x('step', 50)], [b]).map((i) => i.cards.map((c) => c.name))).toEqual([['b.html'], []]);
});
it('puts a file’s card under the latest answer that names it, and no other', () => {
  const cards = (feed: Item[]): string[][] => withCards(feed, [b, a, old]).map((i) => i.cards.map((c) => c.name));
  expect(cards([x('you', 10), x('said', 12, 'See [it](docs/mock/a%20b.html) and [again](a%20b.html)'), x('step', 20), x('step', 30), x('said', 40, 'Still [it](<docs/mock/a b.html>)')])).toEqual([[], [], [], [], ['a b.html', 'b.html']]); expect(withCards([], [a])).toEqual([]);
});
it('orders the cards as the answer names them, then what it saved and did not name, newest first', () => {
  const [p, q, r, s] = [o('m/p.html', 21), o('m/q.html', 22), o('m/r.html', 23), o('m/s.html', 24)];
  expect(withCards([x('you', 10), x('step', 20), x('step', 30), x('said', 40, '`m/s.html` then [p](m/p.html)')], [p, q, r, s]).map((i) => i.cards.map((c) => c.name))).toEqual([[], [], [], ['s.html', 'p.html', 'r.html', 'q.html']]);
});
it('leaves a saved file at its step until the turn has an answer, and never takes it into the next turn', () => {
  const at = (feed: Item[]): number[] => withCards(feed, [b]).map((i) => i.cards.length);
  expect(at([x('you', 10), x('step', 20), x('step', 30)])).toEqual([0, 1, 0]); expect(at([x('you', 10), x('step', 20), x('you', 30), x('said', 40, 'No file here.')])).toEqual([0, 1, 0, 0]);
});
