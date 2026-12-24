import { expect, it } from 'vitest';
import { fold, sumOf, type Item } from '../src/ghosts/fold';

const step = (does: string | null, file = '', o: Partial<Item> = {}): Item => ({ kind: 'step', at: 1, text: `${does} ${file}`, does, file, ...o }), said: Item = { kind: 'said', at: 2, text: 'Hi' };

it('folds steps that follow each other, and leaves a single one and the words alone', () => {
  expect(fold([step('read', 'a'), step('read', 'b', { failed: true }), said, step('build', 'a'), said]).map((p) => ('item' in p ? p.item.kind : [p.steps.length, p.failed]))).toEqual([[2, 1], 'said', 'step', 'said']); expect(fold([])).toEqual([]);
});
it('counts a file once, and says only what happened', () => {
  expect(sumOf([step('read', 'a'), step('read', 'a'), step('read', 'b'), step('build', 'a'), step('test'), step(null)])).toBe('6 steps: read 2 files, changed 1 file, ran 1 check'); expect(sumOf([step('read'), step(null)])).toBe('2 steps');
});
it('gives a fold the same key when more steps follow, so it stays open', () => { const a = [step('read', 'a'), step('read', 'b')], key = (l: Item[]): string => (fold(l)[0] as { key: string }).key; expect(key(a)).toBe(key([...a, step('test')])); });
