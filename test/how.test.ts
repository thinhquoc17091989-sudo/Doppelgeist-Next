import { describe, expect, it } from 'vitest';
import { label, modelName, next } from '../src/ghosts/how';

describe('the model and effort of a session', () => {
  it.each([['claude-opus-5-6', 'Opus 5.6'], ['claude-opus-4-1-20250805', 'Opus 4.1'], ['claude-sonnet-4-20250514', 'Sonnet 4'], ['claude-3-5-sonnet-20241022', 'Sonnet 3.5'], ['sonnet', 'Sonnet'], ['my-gateway/x', 'my-gateway/x'], ['', '']])('%s is %s', (id, name) => expect(modelName(id)).toBe(name));
  it('says both in short, and nothing before the first answer', () => { expect(label({ model: 'claude-opus-5-6', effort: 'xhigh' })).toBe('Opus 5.6 · extra'); expect(label({ model: 'claude-opus-5-6' })).toBe('Opus 5.6'); expect(label({})).toBe(''); });
  it('shows a choice until an answer came from it', () => {
    const last = { model: 'claude-opus-5-6', effort: 'medium' }; expect(next({}, last)).toEqual({ ...last, later: false }); expect(next({ model: 'opus', effort: 'medium' }, last)).toEqual({ ...last, later: false });
    expect(next({ model: 'sonnet' }, last)).toEqual({ model: 'sonnet', effort: 'medium', later: true }); expect(next({ effort: 'max' }, last)).toEqual({ ...last, effort: 'max', later: true });
  });
});
