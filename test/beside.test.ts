import { describe, expect, it } from 'vitest';
import { drawingsIn, keyOfTab } from '../src/ghosts/beside';
import { keyOfDrawing, kindOf, titleOf } from '../src/ghosts/diagram';
import { blocks } from '../src/ghosts/words';

const flow = 'flowchart TD\n  Lock[Bike lock] --> Ride[Ride service]';

describe('a diagram in a chat', () => {
  it.each([
    [flow, 'flow'], ['graph LR\n A --> B', 'flow'], ['%% a note\nflowchart TD\n A --> B{Late?}', 'activity'], ['flowchart TD\n S([Start]) --> B', 'activity'],
    ['---\ntitle: A return\n---\nsequenceDiagram\n A->>B: locked', 'sequence'], ['stateDiagram-v2\n [*] --> Idle', 'state'], ['classDiagram\n class Bike', 'other'], ['', 'other'],
  ])('%j is drawn as %s', (text, kind) => expect(kindOf(text)).toBe(kind));
  it('is called by its own title, else the heading above it, else what it is', () => {
    expect(titleOf('---\ntitle: A return\n---\nflowchart TD\n A', 'Fees')).toBe('A return'); expect(titleOf(flow, 'How a **return** is charged')).toBe('How a return is charged');
    expect(titleOf(flow)).toBe('Diagram'); expect(titleOf('sequenceDiagram\n A->>B: x')).toBe('Sequence');
  });
  it('is found in a reply with its heading, and other code is left alone', () => {
    const said = `## A return\n\n\`\`\`mermaid\n${flow}\n\`\`\`\n\n\`\`\`ts\nconst x = 1;\n\`\`\``;
    expect(drawingsIn(said)).toEqual([{ title: 'A return', text: flow }]);
    expect(blocks(said).filter((b) => b.is === 'code')).toEqual([{ is: 'code', text: flow, lang: 'mermaid' }, { is: 'code', text: 'const x = 1;' }]);
  });
  it('is one tab however often it is shown', () => {
    expect(keyOfTab({ d: { title: 'a', text: flow } })).toBe(keyOfTab({ d: { title: 'b', text: `${flow}\n` } }));
    expect(keyOfDrawing(flow)).not.toBe(keyOfDrawing(`${flow} `.replace('Ride service', 'Billing'))); expect(keyOfTab({ file: 'docs/fee-rules.md', name: 'fee-rules.md' })).toBe('f:docs/fee-rules.md');
  });
});
