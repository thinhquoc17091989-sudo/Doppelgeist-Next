import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parse } from '../src/core/mermaid.ts';
import { parsePlatform } from '../src/core/platform.ts';
import { contextIds } from '../src/core/ports.ts';
import { buildExportModel, isTestFile, SCHEMA_VERSION, type ModelInput } from '../src/core/export-model.ts';

const SCHEMA = JSON.parse(readFileSync('docs/schema/architecture-model.v1.json', 'utf8'));

/** The parts of JSON Schema the v1 schema uses: type, const, enum, required, properties, additionalProperties, items. */
function check(value: unknown, s: Record<string, unknown>, at = '$'): string[] {
  const errs: string[] = [];
  const types = s['type'] === undefined ? null : ([] as string[]).concat(s['type'] as string | string[]);
  const kind = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
  if (types && !types.some((t) => t === kind || (t === 'integer' && Number.isInteger(value)))) return [`${at}: ${kind} is not ${types.join('|')}`];
  if ('const' in s && value !== s['const']) errs.push(`${at}: not ${String(s['const'])}`);
  if (Array.isArray(s['enum']) && !(s['enum'] as unknown[]).includes(value)) errs.push(`${at}: ${String(value)} not in enum`);
  if (kind === 'object' && value) {
    const o = value as Record<string, unknown>;
    for (const k of (s['required'] as string[] | undefined) ?? []) if (!(k in o)) errs.push(`${at}.${k}: missing`);
    const props = (s['properties'] as Record<string, Record<string, unknown>> | undefined) ?? {};
    for (const [k, v] of Object.entries(o)) {
      if (props[k]) errs.push(...check(v, props[k]!, `${at}.${k}`));
      else if (s['additionalProperties'] === false) errs.push(`${at}.${k}: not allowed`);
    }
  }
  if (kind === 'array' && s['items']) (value as unknown[]).forEach((v, i) => errs.push(...check(v, s['items'] as Record<string, unknown>, `${at}[${i}]`)));
  return errs;
}

const SHOP = `# shop

\`\`\`mermaid
flowchart TD
  %% detail: shop/checkout
  Checkout[Checkout]
  Orders[Orders]
  Stripe[[Stripe]]
  Checkout -->|place order| Orders
  Checkout -->|charge| Stripe
\`\`\`

- R1: A buyer pays for the cart.
- R2: Every order is kept.

| Element | Responsibility | Requirements | Status | Code |
|---|---|---|---|---|
| Checkout | Takes payment. | R1 | approved | - |
| Orders | Keeps orders. | R2 | approved | src/orders/** |
| Stripe | Card payments. | R1 | approved | - |
`;

const CHECKOUT = `# shop/checkout

\`\`\`mermaid
flowchart TD
  Orders[Orders]
  %% type: Node.js module
  Cart[Cart]
  Pay[Payment]
  Draft[Draft idea]
  Cart -->|totals| Pay
  Pay -->|order| Orders
  Pay -->|maybe| Draft
\`\`\`

| Element | Responsibility | Requirements | Status | Code |
|---|---|---|---|---|
| Orders | Keeps orders. | R2 | approved | - |
| Cart | Holds the cart. | R1 | approved | src/cart.ts, test/cart.test.ts |
| Pay | Charges the card. | R1 | approved | - |
| Draft | Only proposed. | R1 | proposed | - |
`;

const PLATFORM = `# platform

\`\`\`mermaid
flowchart TD
  Node[Node 22]
\`\`\`

| Box | Kind | Built with | Holds | Why | Source | Status |
|---|---|---|---|---|---|---|
| Node | runtime | Node 22 | Checkout | The service. | yours | approved |

## Rules
- No card numbers in logs.
`;

function input(): ModelInput {
  const shop = parse(SHOP), checkout = parse(CHECKOUT);
  return {
    project: 'shop',
    views: [
      { id: 'shop/checkout', model: checkout, contexts: contextIds(checkout, shop), approved: { commit: 'abc1234', at: '2026-12-10T03:00:00.000Z', by: 'Thinh Lam' },
        boxes: { cart: { x: 10.04, y: 20, w: 170, h: 92 } }, drawn: { 'cart>pay': 'bus' }, svg: 'shop/checkout.svg' },
      { id: 'shop', model: shop, contexts: new Set(), svg: 'shop.svg' },
    ],
    trace: { pay: { codePath: 'src/pay.ts', testPath: 'test/pay.test.ts' } },
    files: ['src/orders/store.ts', 'src/orders/store.test.ts', 'src/cart.ts', 'test/cart.test.ts', 'src/pay.ts', 'test/pay.test.ts', 'README.md'],
    platform: parsePlatform(PLATFORM),
  };
}

describe('model.json', () => {
  const m = buildExportModel(input());

  it('validates against its schema', () => {
    expect(check(m, SCHEMA)).toEqual([]);
    expect(m.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('lists views with their parent, a title from the block they open out of, and their approval', () => {
    expect(m.views.map((v) => [v.id, v.parent, v.title])).toEqual([['shop', null, 'shop'], ['shop/checkout', 'shop', 'Checkout']]);
    expect(m.views[1]!.approved).toEqual({ commit: 'abc1234', at: '2026-12-10T03:00:00.000Z', by: 'Thinh Lam' });
    expect(m.views[0]!.approved).toEqual({ commit: null, at: null, by: null });
  });

  it('lists only approved blocks, each once, and context pills apart', () => {
    expect(m.blocks.map((b) => `${b.view}:${b.id}`).sort()).toEqual(['shop/checkout:cart', 'shop/checkout:pay', 'shop:checkout', 'shop:orders', 'shop:stripe']);
    expect(m.contexts).toEqual([{ id: 'orders', view: 'shop/checkout', from: 'shop' }]);
    expect(m.edges.some((e) => e.to === 'draft')).toBe(false);
  });

  it('separates parts from external systems, and keeps a block\'s own type words', () => {
    const by = new Map(m.blocks.map((b) => [b.id, b]));
    expect(by.get('stripe')).toMatchObject({ type: 'external', role: 'external' });
    expect(by.get('cart')).toMatchObject({ type: 'component', role: 'internal', stereotype: 'Node.js module' });
    expect(by.get('checkout')!.detail).toBe('shop/checkout');
  });

  it('tells code from tests, at file level, from Code patterns and trace.json', () => {
    const by = new Map(m.blocks.map((b) => [b.id, b]));
    expect(by.get('orders')).toMatchObject({ code: ['src/orders/store.ts'], tests: ['src/orders/store.test.ts'] });
    expect(by.get('cart')).toMatchObject({ code: ['src/cart.ts'], tests: ['test/cart.test.ts'] });
    expect(by.get('pay')).toMatchObject({ code: ['src/pay.ts'], tests: ['test/pay.test.ts'] });
    expect(['test/a.ts', 'src/a.test.ts', 'src/a_test.go', 'tests/x.py', 'src/test_x.py', 'src/a.spec.js'].every(isTestFile)).toBe(true);
    expect(['src/testing.ts', 'src/latest.ts'].some(isTestFile)).toBe(false);
  });

  it('keeps requirement texts, positions, and how each edge is drawn', () => {
    const cart = m.blocks.find((b) => b.id === 'cart')!;
    expect(cart.requirements).toEqual([{ id: 'R1', text: 'A buyer pays for the cart.' }]);
    expect(cart.box).toEqual({ x: 10, y: 20, w: 170, h: 92 });
    expect(m.edges.find((e) => e.from === 'cart')).toMatchObject({ to: 'pay', verb: 'totals', drawn: 'bus' });
    expect(m.edges.find((e) => e.from === 'checkout' && e.to === 'orders')!.drawn).toBe('line');
  });

  it('says where blocks run, inside the blocks that hold them, and the platform\'s rules as constraints', () => {
    const by = new Map(m.blocks.map((b) => [b.id, b]));
    expect(by.get('checkout')!.runsOn).toEqual(['Node']);
    expect(by.get('cart')!.runsOn).toEqual(['Node']);
    expect(by.get('orders')!.runsOn).toEqual([]);
    expect(m.platform).toEqual([{ id: 'Node', name: 'Node 22', kind: 'runtime', tech: 'Node 22', runs: ['cart', 'checkout', 'pay'] }]);
    expect(m.constraints).toEqual([{ id: 'C1', text: 'No card numbers in logs.', source: 'architecture/platform.md' }]);
  });

  it('is the same for the same input, with no time of its own', () => {
    expect(JSON.stringify(buildExportModel(input()))).toBe(JSON.stringify(m));
    expect(JSON.stringify(m)).not.toMatch(/exportedAt|generatedAt/);
  });
});
