import { expect, it } from 'vitest';
import { wordAt, WORDS, type Doing } from '../src/ghosts/mood';

it.each(Object.keys(WORDS) as Doing[])('goes through every word for %s, one at a time', (d) => {
  const at = (i: number): string => wordAt(d, 'abc', i * 6000); expect(at(0)).toBe(wordAt(d, 'abc', 5999)); expect(new Set(WORDS[d].map((_, i) => at(i)))).toEqual(new Set(WORDS[d])); expect(at(0)).not.toBe(at(1));
});
