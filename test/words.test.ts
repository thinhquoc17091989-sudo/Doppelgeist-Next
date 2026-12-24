import { expect, it } from 'vitest';
import { bits, blocks, links } from '../src/ghosts/words';

it('finds headings, paragraphs, lists in lists, code and tables', () => {
  expect(blocks('## Plan\nOne\ntwo\n- **a**\n  - b\n    more\n1. c\n\n```js\n- no list\n```\n| x | y |\n|---|:-:|\n| 1 | 2 |')).toEqual([
    { is: 'h', text: 'Plan' }, { is: 'p', text: 'One\ntwo' }, { is: 'list', rows: [{ deep: 0, mark: '•', text: '**a**' }, { deep: 1, mark: '•', text: 'b more' }, { deep: 0, mark: '1.', text: 'c' }] }, { is: 'code', text: '- no list' }, { is: 'table', rows: [['x', 'y'], ['1', '2']] }]);
});
it('finds bold, code and links, and leaves other stars alone', () => {
  expect(bits('**Safe:** see [the `a`](x.html) or `**b**`, 2 * 3 ** 4 and **`npm` now**')).toEqual([{ is: 'b', text: 'Safe:' }, { is: 'text', text: ' see ' }, { is: 'link', text: 'the `a`', to: 'x.html' }, { is: 'text', text: ' or ' }, { is: 'code', text: '**b**' }, { is: 'text', text: ', 2 * 3 ** 4 and ' }, { is: 'b', text: '`npm` now' }]);
  expect(blocks('```\nnever closed')).toEqual([{ is: 'code', text: 'never closed' }]); expect(blocks('')).toEqual([]);
});
it('lists where links go, not those in code', () => expect(links('**[a](a.html)**\n- [b](<b c.html>)\n| [d](d.png) |\n`[e](e.html)`\n```\n[f](f.html)\n```')).toEqual(['a.html', 'b c.html', 'd.png']));
