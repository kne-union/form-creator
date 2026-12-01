/**
 * showIndex 连续编号（同一作用域内含子模块字段，不从 1 重起）。
 *
 * 作用域根：
 * - formInfo.showIndex === true
 * - steps 上 showIndex（或 step.showIndex 覆盖）时，**每一步**各自从 1 起
 *
 * 规则：
 * - 作用域内 DFS：自身 list 字段 → 子 blocks / itemBlocks，连续 1,2,3…
 * - 嵌套 formInfo / object / choice 继续父级计数，不重起
 * - choice：各 option 从同一起点编号；计数按「字段数最多的 option」推进，避免切换选项影响后续序号
 * - list / tableList / editableList：只给「单条模板」编号（每行数字相同），与填写态 List 复用同一套字段节点一致
 * - matrixScale / multiField / 嵌套 steps：不占题干序号
 */

const isIndexableField = field => !!(field && !field.hidden && field.name && field.id);

export const createIndexCounter = (start = 0) => ({
  value: start,
  take() {
    this.value += 1;
    return this.value;
  },
  peek() {
    return this.value;
  }
});

const assignFields = (fields, counter, map) => {
  (fields || []).forEach(field => {
    if (!isIndexableField(field)) {
      return;
    }
    map.set(field.id, counter.take());
  });
};

const countFields = fields => (fields || []).filter(isIndexableField).length;

const measureBlock = block => {
  if (!block || !block.kind) {
    return 0;
  }
  switch (block.kind) {
    case 'formInfo':
    case 'object':
      return countFields(block.list) + (block.blocks || []).reduce((sum, child) => sum + measureBlock(child), 0);
    case 'choice': {
      let max = 0;
      (block.options || []).forEach(option => {
        const n = countFields(option.list) + (option.blocks || []).reduce((sum, child) => sum + measureBlock(child), 0);
        max = Math.max(max, n);
      });
      return max;
    }
    case 'list':
    case 'tableList':
    case 'editableList':
      return countFields(block.list) + (block.itemBlocks || []).reduce((sum, child) => sum + measureBlock(child), 0);
    default:
      return 0;
  }
};

const assignBlock = (block, counter, map) => {
  if (!block || !block.kind) {
    return;
  }
  switch (block.kind) {
    case 'formInfo':
    case 'object': {
      assignFields(block.list, counter, map);
      (block.blocks || []).forEach(child => assignBlock(child, counter, map));
      break;
    }
    case 'choice': {
      const start = counter.peek();
      let maxEnd = start;
      (block.options || []).forEach(option => {
        const optionCounter = createIndexCounter(start);
        assignFields(option.list, optionCounter, map);
        (option.blocks || []).forEach(child => assignBlock(child, optionCounter, map));
        maxEnd = Math.max(maxEnd, optionCounter.peek());
      });
      counter.value = maxEnd;
      break;
    }
    case 'list':
    case 'tableList':
    case 'editableList': {
      assignFields(block.list, counter, map);
      (block.itemBlocks || []).forEach(child => assignBlock(child, counter, map));
      break;
    }
    default:
      break;
  }
};

/**
 * 为作用域根（formInfo / object / step 的 { list, blocks }）生成 fieldId → 1-based 序号。
 * @param {object} root
 * @param {{ enabled?: boolean }} [options]
 * @returns {Map<string, number>}
 */
export const buildFieldIndexMap = (root, { enabled = false } = {}) => {
  const map = new Map();
  if (!enabled || !root) {
    return map;
  }
  const counter = createIndexCounter(0);
  if (root.kind === 'formInfo' || root.kind === 'object') {
    assignBlock(root, counter, map);
    return map;
  }
  // step 或其它 { list, blocks } 容器
  assignFields(root.list, counter, map);
  (root.blocks || []).forEach(child => assignBlock(child, counter, map));
  return map;
};

/**
 * 进入子块时的序号上下文：父级已启用则继续同一 map；
 * 否则仅 formInfo/object 在 showIndex 时新建作用域（steps 按 step 单独建，见 resolveStepIndexContext）。
 */
export const resolveIndexContext = (block, parentCtx = {}) => {
  if (parentCtx.indexMap) {
    return { indexMap: parentCtx.indexMap, indexEnabled: true };
  }
  if (!block || !block.showIndex) {
    return { indexMap: null, indexEnabled: false };
  }
  if (block.kind !== 'formInfo' && block.kind !== 'object') {
    return { indexMap: null, indexEnabled: false };
  }
  return { indexMap: buildFieldIndexMap(block, { enabled: true }), indexEnabled: true };
};

export const resolveStepIndexContext = (step, blockShowIndex) => {
  const enabled = step && step.showIndex != null ? !!step.showIndex : !!blockShowIndex;
  if (!enabled) {
    return { indexMap: null, indexEnabled: false };
  }
  const indexMap = buildFieldIndexMap(step, { enabled: true });
  return { indexMap, indexEnabled: true };
};

export const fieldDisplayIndex = (indexMap, field) => {
  if (!indexMap || !field || !field.id) {
    return null;
  }
  const value = indexMap.get(field.id);
  return value == null ? null : value;
};

export const blockHasIndexedFields = (block, indexMap) => {
  if (!indexMap || !block) {
    return false;
  }
  return (block.list || []).some(field => field && indexMap.has(field.id));
};

// 供单测断言 choice 占位宽度
export const measureIndexableFieldCount = block => measureBlock(block);
