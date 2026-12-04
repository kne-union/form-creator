import { useMemo, useState } from 'react';
import { Empty, message } from 'antd';
import { useIntl } from '@kne/react-intl';
import { useIsMobile, RESPONSIVE_BOUNDARY_CLASS } from '@kne/responsive-utils';
import withLocale from './withLocale';
import {
  blockHasLockedField,
  collectSchemaFields,
  createBlock,
  createChoiceOption,
  createStep,
  defaultSchema,
  findBlock,
  isFieldLocked,
  mapBlocks,
  moveBlockInTree,
  moveItem,
  normalizeSchema,
  hasRenderableContent,
  removeBlockInTree,
  supportsItemBlocks,
  updateBlocks
} from './schema';
import BlockListPanel from './BlockListPanel';
import BlockEditorModal from './BlockEditorModal';
import StepEditorModal from './StepEditorModal';
import ChoiceOptionEditorModal from './ChoiceOptionEditorModal';
import FieldEditorModal from './FieldEditorModal';
import FormActionsEditor from './FormActionsEditor';
import SchemaRenderer from './SchemaRenderer';
import { LocaleTextProvider } from './LocaleTextInput';
import { collectConditionFields, findConditionCycle, getBlockConditionScope, getBlockPlacementScope, getFieldConditionPath, renameConditionReferences } from './fieldCondition';
import style from './style.module.scss';

const FormCreator = withLocale(({ value, defaultValue, onChange, showPreview = true, className, formProps, renderModal, extraToolbar, languages }) => {
  const { formatMessage, locale } = useIntl();
  const isMobile = useIsMobile();
  const [innerSchema, setInnerSchema] = useState(() => normalizeSchema(defaultValue || defaultSchema()));
  const [blockEditorOpen, setBlockEditorOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState(null);
  const [blockParentId, setBlockParentId] = useState(null);
  const [blockParentStepId, setBlockParentStepId] = useState(null);
  const [blockParentOptionId, setBlockParentOptionId] = useState(null);
  const [stepEditorOpen, setStepEditorOpen] = useState(false);
  const [stepContext, setStepContext] = useState(null);
  const [choiceOptionEditorOpen, setChoiceOptionEditorOpen] = useState(false);
  const [choiceOptionContext, setChoiceOptionContext] = useState(null);
  const [fieldEditorOpen, setFieldEditorOpen] = useState(false);
  const [fieldContext, setFieldContext] = useState(null);
  const [editingField, setEditingField] = useState(null);
  const [formActionsOpen, setFormActionsOpen] = useState(false);

  const schema = useMemo(() => normalizeSchema(value ?? innerSchema), [value, innerSchema]);

  const updateSchema = nextSchema => {
    const normalized = normalizeSchema(nextSchema);
    if (value === undefined) {
      setInnerSchema(normalized);
    }
    onChange?.(normalized);
  };

  const clearBlockEditor = () => {
    setBlockEditorOpen(false);
    setEditingBlock(null);
    setBlockParentId(null);
    setBlockParentStepId(null);
    setBlockParentOptionId(null);
  };

  const handleAddBlock = (kind, { parentBlockId, stepId, optionId } = {}) => {
    setEditingBlock(createBlock(kind, kind === 'choice' ? { options: [createChoiceOption({ title: formatMessage({ id: 'choiceOptionFallback' }, { index: 1 }) })] } : undefined));
    setBlockParentId(parentBlockId || null);
    setBlockParentStepId(stepId || null);
    setBlockParentOptionId(optionId || null);
    setBlockEditorOpen(true);
  };

  const handleEditBlock = block => {
    setEditingBlock(block);
    setBlockParentId(null);
    setBlockParentStepId(null);
    setBlockParentOptionId(null);
    setBlockEditorOpen(true);
  };

  const handleSaveBlock = block => {
    const exists = !!findBlock(schema, block.id);
    let nextSchema;
    if (exists) {
      nextSchema = mapBlocks(schema, block.id, () => block);
    } else if (blockParentId && blockParentStepId) {
      nextSchema = mapBlocks(schema, blockParentId, parent => ({
        ...parent,
        items: (parent.items || []).map(step => (step.id === blockParentStepId ? { ...step, blocks: [...(step.blocks || []), block] } : step))
      }));
    } else if (blockParentId && blockParentOptionId) {
      nextSchema = mapBlocks(schema, blockParentId, parent => ({
        ...parent,
        options: (parent.options || []).map(option => (option.id === blockParentOptionId ? { ...option, blocks: [...(option.blocks || []), block] } : option))
      }));
    } else if (blockParentId) {
      nextSchema = mapBlocks(schema, blockParentId, parent => {
        if (supportsItemBlocks(parent.kind)) {
          return {
            ...parent,
            itemBlocks: [...(parent.itemBlocks || []), block]
          };
        }
        return {
          ...parent,
          blocks: [...(parent.blocks || []), block]
        };
      });
    } else {
      nextSchema = {
        ...schema,
        blocks: [...schema.blocks, block]
      };
    }
    const cycle = findConditionCycle(nextSchema);
    if (cycle) {
      message.error(formatMessage({ id: 'visibleWhenCycle' }, { path: cycle.join(' → ') }));
      return false;
    }
    updateSchema(nextSchema);
    clearBlockEditor();
  };

  const handleDeleteBlock = blockId => {
    if (blockHasLockedField(findBlock(schema, blockId))) {
      return;
    }
    updateSchema(updateBlocks(schema, blocks => removeBlockInTree(blocks, blockId)));
  };

  const handleMoveBlock = (blockId, direction) => {
    updateSchema(updateBlocks(schema, blocks => moveBlockInTree(blocks, blockId, direction)));
  };

  const handlePatchBlock = block => {
    if (!block?.id) {
      return;
    }
    updateSchema(mapBlocks(schema, block.id, () => block));
  };

  const handleAddStep = blockId => {
    setStepContext({ blockId, step: createStep() });
    setStepEditorOpen(true);
  };

  const handleEditStep = (blockId, step) => {
    setStepContext({ blockId, step });
    setStepEditorOpen(true);
  };

  const handleSaveStep = step => {
    const { blockId } = stepContext;
    updateSchema(
      mapBlocks(schema, blockId, block => {
        const exists = (block.items || []).some(item => item.id === step.id);
        return {
          ...block,
          items: exists ? block.items.map(item => (item.id === step.id ? step : item)) : [...(block.items || []), step]
        };
      })
    );
    setStepEditorOpen(false);
    setStepContext(null);
  };

  const handleDeleteStep = (blockId, stepId) => {
    updateSchema(
      mapBlocks(schema, blockId, block => ({
        ...block,
        items: (block.items || []).filter(item => item.id !== stepId || blockHasLockedField(item))
      }))
    );
  };

  const handleMoveStep = (blockId, stepId, direction) => {
    updateSchema(
      mapBlocks(schema, blockId, block => ({
        ...block,
        items: moveItem(block.items || [], stepId, direction, blockHasLockedField)
      }))
    );
  };

  const handleAddChoiceOption = blockId => {
    setChoiceOptionContext({ blockId, option: createChoiceOption() });
    setChoiceOptionEditorOpen(true);
  };

  const handleEditChoiceOption = (blockId, option) => {
    setChoiceOptionContext({ blockId, option });
    setChoiceOptionEditorOpen(true);
  };

  const handleSaveChoiceOption = option => {
    const { blockId } = choiceOptionContext;
    updateSchema(
      mapBlocks(schema, blockId, block => {
        const exists = (block.options || []).some(item => item.id === option.id);
        return {
          ...block,
          options: exists ? block.options.map(item => (item.id === option.id ? option : item)) : [...(block.options || []), option]
        };
      })
    );
    setChoiceOptionEditorOpen(false);
    setChoiceOptionContext(null);
  };

  const handleDeleteChoiceOption = (blockId, optionId) => {
    updateSchema(
      mapBlocks(schema, blockId, block => ({
        ...block,
        options: (block.options || []).filter(item => item.id !== optionId || blockHasLockedField(item))
      }))
    );
  };

  const handleMoveChoiceOption = (blockId, optionId, direction) => {
    updateSchema(
      mapBlocks(schema, blockId, block => ({
        ...block,
        options: moveItem(block.options || [], optionId, direction, blockHasLockedField)
      }))
    );
  };

  const normalizeFieldScope = scope => {
    if (typeof scope === 'string' || scope == null) {
      return { stepId: scope };
    }
    return scope;
  };

  const handleAddField = (blockId, scope) => {
    setFieldContext({ blockId, ...normalizeFieldScope(scope) });
    setEditingField(null);
    setFieldEditorOpen(true);
  };

  const handleEditField = (blockId, field, scope) => {
    if (isFieldLocked(field)) {
      return;
    }
    setFieldContext({ blockId, ...normalizeFieldScope(scope) });
    setEditingField(field);
    setFieldEditorOpen(true);
  };

  const handleSaveField = field => {
    const { blockId, stepId, optionId } = fieldContext || {};
    let nextSchema = mapBlocks(schema, blockId, block => {
      if (block.kind === 'steps') {
        return {
          ...block,
          items: (block.items || []).map(step => {
            if (step.id !== stepId) {
              return step;
            }
            const exists = (step.list || []).some(item => item.id === field.id);
            return {
              ...step,
              list: exists ? step.list.map(item => (item.id === field.id ? field : item)) : [...(step.list || []), field]
            };
          })
        };
      }
      if (block.kind === 'choice') {
        return {
          ...block,
          options: (block.options || []).map(option => {
            if (option.id !== optionId) {
              return option;
            }
            const exists = (option.list || []).some(item => item.id === field.id);
            return {
              ...option,
              list: exists ? option.list.map(item => (item.id === field.id ? field : item)) : [...(option.list || []), field]
            };
          })
        };
      }
      const exists = (block.list || []).some(item => item.id === field.id);
      return {
        ...block,
        list: exists ? block.list.map(item => (item.id === field.id ? field : item)) : [...(block.list || []), field]
      };
    });
    if (editingField?.name && editingField.name !== field.name) {
      const scope = getBlockConditionScope(schema, blockId);
      nextSchema = renameConditionReferences(nextSchema, getFieldConditionPath(scope, editingField.name), getFieldConditionPath(scope, field.name));
    }
    const cycle = findConditionCycle(nextSchema);
    if (cycle) {
      message.error(formatMessage({ id: 'visibleWhenCycle' }, { path: cycle.join(' → ') }));
      return false;
    }
    updateSchema(nextSchema);
    setFieldEditorOpen(false);
    setFieldContext(null);
    setEditingField(null);
  };

  const handleDeleteField = (blockId, fieldId, scope) => {
    const { stepId, optionId } = normalizeFieldScope(scope);
    updateSchema(
      mapBlocks(schema, blockId, block => {
        if (block.kind === 'steps') {
          return {
            ...block,
            items: (block.items || []).map(step => (step.id === stepId ? { ...step, list: (step.list || []).filter(item => item.id !== fieldId || isFieldLocked(item)) } : step))
          };
        }
        if (block.kind === 'choice') {
          return {
            ...block,
            options: (block.options || []).map(option => (option.id === optionId ? { ...option, list: (option.list || []).filter(item => item.id !== fieldId || isFieldLocked(item)) } : option))
          };
        }
        return {
          ...block,
          list: (block.list || []).filter(item => item.id !== fieldId || isFieldLocked(item))
        };
      })
    );
  };

  const handleMoveField = (blockId, fieldId, direction, scope) => {
    const { stepId, optionId } = normalizeFieldScope(scope);
    updateSchema(
      mapBlocks(schema, blockId, block => {
        if (block.kind === 'steps') {
          return {
            ...block,
            items: (block.items || []).map(step => (step.id === stepId ? { ...step, list: moveItem(step.list || [], fieldId, direction) } : step))
          };
        }
        if (block.kind === 'choice') {
          return {
            ...block,
            options: (block.options || []).map(option => (option.id === optionId ? { ...option, list: moveItem(option.list || [], fieldId, direction) } : option))
          };
        }
        return {
          ...block,
          list: moveItem(block.list || [], fieldId, direction)
        };
      })
    );
  };

  const currentFieldScope = fieldContext ? collectSchemaFields(schema, { blockId: fieldContext.blockId, stepId: fieldContext.stepId, optionId: fieldContext.optionId }) : [];
  const triggerFields = useMemo(() => collectConditionFields(schema).filter(item => !item.inList), [schema]);
  const conditionProps = useMemo(
    () =>
      fieldContext
        ? {
            schema,
            scope: getBlockConditionScope(schema, fieldContext.blockId),
            triggerFields
          }
        : null,
    [schema, fieldContext, triggerFields]
  );
  const blockConditionProps = useMemo(() => {
    if (!blockEditorOpen || !editingBlock) {
      return null;
    }
    let scope = editingBlock.id ? getBlockPlacementScope(schema, editingBlock.id) : null;
    if (!scope) {
      const parent = blockParentId ? findBlock(schema, blockParentId) : null;
      const parentPlacement = blockParentId ? getBlockPlacementScope(schema, blockParentId) : { inList: false };
      const inItemBlocks = !!(parent && supportsItemBlocks(parent.kind) && !blockParentStepId && !blockParentOptionId);
      scope = { inList: !!(parentPlacement?.inList || inItemBlocks) };
    }
    return {
      schema,
      scope,
      triggerFields
    };
  }, [schema, blockEditorOpen, editingBlock, blockParentId, blockParentStepId, blockParentOptionId, triggerFields]);
  const toolbarExtra = typeof extraToolbar === 'function' ? extraToolbar({ schema }) : extraToolbar;

  return (
    <LocaleTextProvider languages={languages}>
      <div className={[style['form-creator'], RESPONSIVE_BOUNDARY_CLASS, isMobile ? style['is-mobile'] : '', className].filter(Boolean).join(' ')}>
        <div className={style['editor-pane']}>
          <BlockListPanel
            blocks={schema.blocks}
            onAddBlock={handleAddBlock}
            onEditBlock={handleEditBlock}
            onDeleteBlock={handleDeleteBlock}
            onMoveBlock={handleMoveBlock}
            onPatchBlock={handlePatchBlock}
            onAddField={handleAddField}
            onEditField={handleEditField}
            onDeleteField={handleDeleteField}
            onMoveField={handleMoveField}
            onAddStep={handleAddStep}
            onEditStep={handleEditStep}
            onDeleteStep={handleDeleteStep}
            onMoveStep={handleMoveStep}
            onAddChoiceOption={handleAddChoiceOption}
            onEditChoiceOption={handleEditChoiceOption}
            onDeleteChoiceOption={handleDeleteChoiceOption}
            onMoveChoiceOption={handleMoveChoiceOption}
            onOpenFormActions={() => setFormActionsOpen(true)}
            extraToolbar={toolbarExtra}
          />
        </div>
        {showPreview ? (
          <div className={style['preview-pane']}>
            <div className={style['preview-body']}>
              {hasRenderableContent(schema) ? (
                <SchemaRenderer schema={schema} preview formProps={formProps} locale={locale} languages={languages} />
              ) : (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={formatMessage({ id: 'emptyBlockList' })} />
              )}
            </div>
          </div>
        ) : null}
        <BlockEditorModal open={blockEditorOpen} block={editingBlock} conditionProps={blockConditionProps} renderModal={renderModal} onCancel={clearBlockEditor} onSave={handleSaveBlock} />
        <StepEditorModal
          open={stepEditorOpen}
          step={stepContext?.step}
          renderModal={renderModal}
          onCancel={() => {
            setStepEditorOpen(false);
            setStepContext(null);
          }}
          onSave={handleSaveStep}
        />
        <ChoiceOptionEditorModal
          open={choiceOptionEditorOpen}
          option={choiceOptionContext?.option}
          renderModal={renderModal}
          onCancel={() => {
            setChoiceOptionEditorOpen(false);
            setChoiceOptionContext(null);
          }}
          onSave={handleSaveChoiceOption}
        />
        <FieldEditorModal
          open={fieldEditorOpen}
          field={editingField}
          fieldList={currentFieldScope}
          conditionProps={conditionProps}
          renderModal={renderModal}
          onCancel={() => {
            setFieldEditorOpen(false);
            setFieldContext(null);
            setEditingField(null);
          }}
          onSave={handleSaveField}
        />
        <FormActionsEditor
          open={formActionsOpen}
          value={schema.actions}
          renderModal={renderModal}
          onCancel={() => setFormActionsOpen(false)}
          onSave={actions => {
            updateSchema({ ...schema, actions });
            setFormActionsOpen(false);
          }}
        />
      </div>
    </LocaleTextProvider>
  );
});

export default FormCreator;
