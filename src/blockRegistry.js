import { createDataKey } from './schema';
import { normalizeVisibleWhen } from './fieldCondition';

export const BLOCK_KINDS = {
  formInfo: {
    labelId: 'blockKind_formInfo',
    color: 'blue',
    hasFieldList: true,
    descriptionId: 'blockKindDesc_formInfo'
  },
  list: {
    labelId: 'blockKind_list',
    color: 'cyan',
    hasFieldList: true,
    requiresName: true,
    descriptionId: 'blockKindDesc_list'
  },
  tableList: {
    labelId: 'blockKind_tableList',
    color: 'geekblue',
    hasFieldList: true,
    requiresName: true,
    descriptionId: 'blockKindDesc_tableList'
  },
  editableList: {
    labelId: 'blockKind_editableList',
    color: 'green',
    hasFieldList: true,
    requiresName: true,
    descriptionId: 'blockKindDesc_editableList'
  },
  multiField: {
    labelId: 'blockKind_multiField',
    color: 'purple',
    requiresName: true,
    descriptionId: 'blockKindDesc_multiField'
  },
  matrixScale: {
    labelId: 'blockKind_matrixScale',
    color: 'volcano',
    requiresName: true,
    descriptionId: 'blockKindDesc_matrixScale'
  },
  object: {
    labelId: 'blockKind_object',
    color: 'orange',
    hasFieldList: true,
    requiresName: true,
    descriptionId: 'blockKindDesc_object'
  },
  choice: {
    labelId: 'blockKind_choice',
    color: 'magenta',
    hasChoiceOptions: true,
    descriptionId: 'blockKindDesc_choice'
  },
  steps: {
    labelId: 'blockKind_steps',
    color: 'gold',
    hasSteps: true,
    descriptionId: 'blockKindDesc_steps'
  }
};

/** editableList 添加按钮位置，与 @kne/form-info EditableList addPosition 一致 */
export const ADD_POSITIONS = ['bottom', 'top', 'both'];

/** matrixScale 布局：options 选项组矩阵 / columns 单元格矩阵 / field 每行一个字段 */
export const MATRIX_LAYOUTS = ['options', 'columns', 'field'];

/** steps 导航样式：default 为 antd 完整步骤条；focus 突出当前步骤标题，其余收成序号 */
export const STEPS_STYLES = ['default', 'focus'];

export const getBlockKindOptions = formatMessage =>
  Object.entries(BLOCK_KINDS).map(([value, config]) => ({
    label: typeof formatMessage === 'function' ? formatMessage({ id: config.labelId }) : config.labelId,
    value
  }));

export const getBlockDefinition = kind => BLOCK_KINDS[kind];

export const blockToFormValues = block => ({
  kind: block.kind,
  title: block.title || '',
  subtitle: block.subtitle || '',
  column: block.column ?? 2,
  gap: block.gap ?? 24,
  bordered: !!block.bordered,
  important: !!block.important,
  showIndex: !!block.showIndex,
  name: block.name || '',
  label: block.label || '',
  addText: block.addText || '',
  maxLength: block.maxLength ?? null,
  minLength: block.minLength ?? null,
  addPosition: ADD_POSITIONS.includes(block.addPosition) ? block.addPosition : 'bottom',
  fieldType: block.fieldType || (block.kind === 'matrixScale' ? 'RadioGroup' : 'Input'),
  layout: MATRIX_LAYOUTS.includes(block.layout) ? block.layout : 'options',
  rowTitle: block.rowTitle || '',
  required: typeof block.rule === 'string' && block.rule.split(' ').includes('REQ'),
  // 兼容旧字段 autoStep / advanceOnSubmit
  showLastSubmit: block.showLastSubmit !== false && block.advanceOnSubmit !== false && block.autoStep !== false,
  stepsStyle: STEPS_STYLES.includes(block.stepsStyle) ? block.stepsStyle : 'default',
  mode: block.mode === 'multiple' ? 'multiple' : 'single',
  selectorName: block.selectorName || '',
  selectorInData: block.selectorInData !== false,
  visibleWhen: block.visibleWhen
});

export const formValuesToBlock = (values, existingBlock = {}) => {
  const kind = values.kind || existingBlock.kind;
  const mode = values.mode === 'multiple' ? 'multiple' : 'single';
  const visibleWhen = normalizeVisibleWhen(values.visibleWhen);
  const next = {
    ...existingBlock,
    kind,
    title: values.title,
    subtitle: values.subtitle,
    column: values.column ?? 2,
    gap: values.gap ?? 24,
    bordered: !!values.bordered,
    important: !!values.important,
    showIndex: !!values.showIndex,
    name: values.name,
    label: values.label,
    addText: values.addText || undefined,
    maxLength: values.maxLength ?? undefined,
    minLength: values.minLength ?? undefined,
    addPosition: kind === 'editableList' && ADD_POSITIONS.includes(values.addPosition) && values.addPosition !== 'bottom' ? values.addPosition : undefined,
    fieldType: values.fieldType || (kind === 'matrixScale' ? 'RadioGroup' : 'Input'),
    stepsStyle: kind === 'steps' && STEPS_STYLES.includes(values.stepsStyle) && values.stepsStyle !== 'default' ? values.stepsStyle : undefined,
    mode,
    selectorName: values.selectorName || '',
    selectorInData: values.selectorInData !== false
  };
  delete next.autoStep;
  delete next.advanceOnSubmit;
  if (kind === 'steps') {
    next.showLastSubmit = values.showLastSubmit !== false;
  } else {
    delete next.showLastSubmit;
  }
  if (visibleWhen) {
    next.visibleWhen = visibleWhen;
  } else {
    delete next.visibleWhen;
  }

  if (kind === 'matrixScale') {
    const layout = MATRIX_LAYOUTS.includes(values.layout) ? values.layout : 'options';
    next.layout = layout;
    next.rowTitle = values.rowTitle || undefined;
    next.rule = values.required ? 'REQ' : undefined;
    if (layout === 'options') {
      next.columns = undefined;
      if (!Array.isArray(next.options) || !next.options.length) {
        next.options = [{ label: '', value: '' }];
      }
    } else if (layout === 'columns') {
      next.options = undefined;
      if (!Array.isArray(next.columns) || !next.columns.length) {
        next.columns = [{ label: '', name: createDataKey('col') }];
      }
    } else {
      next.options = undefined;
      next.columns = undefined;
    }
    if (!Array.isArray(next.rows) || !next.rows.length) {
      next.rows = [{ label: '', name: createDataKey('row') }];
    }
  }

  if (kind === 'choice' && mode !== 'multiple') {
    next.minLength = undefined;
    next.maxLength = undefined;
  }

  return next;
};

export const stepToFormValues = step => ({
  title: step.title || '',
  column: step.column ?? 2
});

export const formValuesToStep = (values, existingStep = {}) => ({
  ...existingStep,
  title: values.title,
  column: values.column ?? 2
});

export const choiceOptionToFormValues = option => ({
  title: option.title || ''
});

export const formValuesToChoiceOption = (values, existingOption = {}) => ({
  ...existingOption,
  title: values.title
});
