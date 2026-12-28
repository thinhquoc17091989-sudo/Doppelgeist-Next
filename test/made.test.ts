import { expect, it } from 'vitest';
import type { Item } from '../src/ghosts/fold';
import { outputAt, withCards, type Output } from '../src/ghosts/made';

const o = (file: string, at = 5): Output => ({ file, name: file.split('/').at(-1)!, at, kind: 'page' }), a = o('docs/mock/a b.html'), b = o('docs/mock/b.html', 25), old = o('old.html', 1);
const x = (kind: Item['kind'], at: number, text = ''): Item => ({ kind, at, text });
it.each([['docs/mock/a%20b.html#top', a], ['C:\\w\\docs\\mock\\b.html', b], ['../mock/b.html', b], ['b.html:12', b], ['xb.html', undefined], ['https://x.example/docs/mock/b.html', undefined], ['', undefined], ['src/b.ts', undefined]])('%s', (p, is) => expect(outputAt(p, [a, b])).toBe(is));
it('puts the card under a message that names the file as code', () => {
  expect(withCards([x('said', 40, 'To compare, open `docs/mock/b.html`.'), x('step', 50)], [b]).map((i) => i.cards.map((c) => c.name))).toEqual([['b.html'], []]);
});
it('puts a card under each message that links it, and else where it was saved', () => {
  const cards = (feed: Item[]): string[][] => withCards(feed, [b, a, old]).map((i) => i.cards.map((c) => c.name));
  expect(cards([x('you', 10), x('said', 12, 'See [it](docs/mock/a%20b.html) and [again](a%20b.html)'), x('step', 20), x('step', 30), x('said', 40, 'Still [it](<docs/mock/a b.html>)')])).toEqual([[], ['a b.html'], ['b.html'], [], ['a b.html']]); expect(withCards([], [a])).toEqual([]);
});
