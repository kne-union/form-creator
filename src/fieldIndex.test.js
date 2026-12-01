import { buildFieldIndexMap, resolveIndexContext, resolveStepIndexContext, measureIndexableFieldCount } from './fieldIndex';

const field = (id, name, extra = {}) => ({ id, name, label: name, ...extra });

describe('fieldIndex continuous numbering', () => {
  test('numbers formInfo fields then nested object/formInfo continuously', () => {
    const root = {
      kind: 'formInfo',
      showIndex: true,
      list: [field('a', 'project'), field('b', 'priority')],
      blocks: [
        {
          kind: 'object',
          name: 'owner',
          list: [field('c', 'name'), field('d', 'email')],
          blocks: [
            {
              kind: 'formInfo',
              list: [field('e', 'note')]
            }
          ]
        }
      ]
    };
    const map = buildFieldIndexMap(root, { enabled: true });
    expect(map.get('a')).toBe(1);
    expect(map.get('b')).toBe(2);
    expect(map.get('c')).toBe(3);
    expect(map.get('d')).toBe(4);
    expect(map.get('e')).toBe(5);
  });

  test('skips hidden fields and keeps sequence', () => {
    const root = {
      kind: 'formInfo',
      list: [field('a', 'one'), field('b', 'two', { hidden: true }), field('c', 'three')],
      blocks: []
    };
    const map = buildFieldIndexMap(root, { enabled: true });
    expect(map.get('a')).toBe(1);
    expect(map.has('b')).toBe(false);
    expect(map.get('c')).toBe(2);
  });

  test('choice options share start index and advance by max option size', () => {
    const root = {
      kind: 'formInfo',
      list: [field('root', 'kind')],
      blocks: [
        {
          kind: 'choice',
          options: [
            { id: 'o1', list: [field('i1', 'team'), field('i2', 'channel')], blocks: [] },
            { id: 'o2', list: [field('e1', 'customer')], blocks: [] }
          ]
        },
        {
          kind: 'formInfo',
          list: [field('after', 'remark')]
        }
      ]
    };
    const map = buildFieldIndexMap(root, { enabled: true });
    expect(map.get('root')).toBe(1);
    expect(map.get('i1')).toBe(2);
    expect(map.get('i2')).toBe(3);
    expect(map.get('e1')).toBe(2);
    expect(map.get('after')).toBe(4);
    expect(measureIndexableFieldCount(root.blocks[0])).toBe(2);
  });

  test('list template continues parent numbers without multiplying rows', () => {
    const root = {
      kind: 'formInfo',
      list: [field('a', 'title')],
      blocks: [
        {
          kind: 'list',
          name: 'items',
          list: [field('b', 'issue'), field('c', 'severity')],
          itemBlocks: [{ kind: 'formInfo', list: [field('d', 'plan')] }]
        }
      ]
    };
    const map = buildFieldIndexMap(root, { enabled: true });
    expect(map.get('a')).toBe(1);
    expect(map.get('b')).toBe(2);
    expect(map.get('c')).toBe(3);
    expect(map.get('d')).toBe(4);
  });

  test('resolveIndexContext reuses parent map and does not restart on nested showIndex', () => {
    const root = {
      kind: 'formInfo',
      showIndex: true,
      list: [field('a', 'one')],
      blocks: [{ kind: 'formInfo', showIndex: true, list: [field('b', 'two')], blocks: [] }]
    };
    const parent = resolveIndexContext(root, {});
    expect(parent.indexMap.get('a')).toBe(1);
    expect(parent.indexMap.get('b')).toBe(2);
    const child = resolveIndexContext(root.blocks[0], parent);
    expect(child.indexMap).toBe(parent.indexMap);
    expect(child.indexMap.get('b')).toBe(2);
  });

  test('each step gets its own index scope', () => {
    const step1 = { list: [field('a', 'q1'), field('b', 'q2')], blocks: [] };
    const step2 = { list: [field('c', 'q3')], blocks: [] };
    const s1 = resolveStepIndexContext(step1, true);
    const s2 = resolveStepIndexContext(step2, true);
    expect(s1.indexMap.get('a')).toBe(1);
    expect(s1.indexMap.get('b')).toBe(2);
    expect(s2.indexMap.get('c')).toBe(1);
  });
});
