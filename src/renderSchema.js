import { createElement, Fragment } from 'react';
import { Tooltip } from 'antd';
import { ArrowLeftOutlined, ArrowRightOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import FormInfo, { Form, List, TableList, EditableList, MultiField, MatrixScale, Steps } from '@kne/form-info';
import InfoPage from '@kne/info-page';
import { getFieldComponent, getFieldDefinition } from './fieldRegistry';
import { createApiFromOptions } from './fields/optionsApi';
import { MAX_BLOCK_DEPTH, normalizeSchema, collectBlockFieldNames, collectBlockClearNames, resolveMatrixLayout } from './schema';
import ChoiceBlock from './ChoiceBlock';
import FocusSteps from './FocusSteps';
import ConditionalFormInfo from './ConditionalFormInfo';
import ConditionalBlock from './ConditionalBlock';
import { collectTriggerNames, hasVisibleWhen } from './fieldCondition';
import { createLocalizedRules } from './localizedRules';
import { blockHasIndexedFields, fieldDisplayIndex, resolveIndexContext, resolveStepIndexContext } from './fieldIndex';
import style from './style.module.scss';

const buildLabelTips = tips => {
  if (tips == null || !String(tips).trim()) {
    return undefined;
  }
  return createElement(Tooltip, { title: tips }, createElement(QuestionCircleOutlined, { className: style['field-label-tips-icon'] }));
};

const resolvePartRootClassName = (depth, ...extra) => {
  // 顶层模块一律重设一级标题，嵌入外层 FormInfo Part 时不降为二级胶囊
  const names = [depth === 0 ? InfoPage.partRootClassName : null, ...extra].filter(Boolean);
  return names.length ? names.join(' ') : undefined;
};

const buildFieldLabel = field => {
  const base = field?.label != null && String(field.label).trim() ? String(field.label).trim() : field?.name || '';
  return base || undefined;
};

/** displayIndex 为 1-based 连续序号 */
const buildIndexedLabelRender = displayIndex => {
  return ({ label }) => {
    const text = label != null ? String(label).replace(/\u200b/g, '') : '';
    return createElement(Fragment, null, createElement('span', { className: style['field-label-index'] }, `${displayIndex}.`), text ? createElement('span', { className: style['field-label-main'] }, text) : null);
  };
};

const renderFieldEntries = (fields = [], preview = false, { namePrefix, locale, indexMap = null } = {}) =>
  (fields || [])
    .filter(field => !field.hidden)
    .map(field => {
      const Component = getFieldComponent(field.type, field);
      if (!Component) {
        return null;
      }
      const definition = getFieldDefinition(field.type);
      const props = { ...(definition?.defaultProps || {}), ...(field.props || {}) };

      if (definition?.optionsAllowDescription && props.options?.length && !props.api && !definition.optionsAllowChildren) {
        props.api = createApiFromOptions(props.options);
      }

      if (!Array.isArray(props.placeholder) && props.placeholder != null && !String(props.placeholder).trim()) {
        delete props.placeholder;
      }

      delete props.range;

      // 选择组：inline 仅编辑器用；props.block（块级选项）经 isBlock 透传。
      // form-info / react-form-plus 会吃掉布局用 block，并把 isBlock remap 为控件 block。
      // 未开块级选项且 inline=false 时沿用旧纵向兜底。
      if (field.type === 'RadioGroup' || field.type === 'CheckboxGroup' || field.type === 'RadioGroupOther' || field.type === 'CheckboxGroupOther') {
        const optionsInline = props.inline !== false;
        const choiceBlock = !!props.block;
        delete props.inline;
        delete props.block;
        if (choiceBlock) {
          props.isBlock = true;
        }
        if (!choiceBlock && !optionsInline) {
          if (field.type === 'RadioGroup' || field.type === 'RadioGroupOther') {
            props.vertical = true;
          }
          props.className = [props.className, style['option-group-stack']].filter(Boolean).join(' ');
        }
      }

      const description = field.description != null && String(field.description).trim() ? field.description : undefined;
      const fieldName = namePrefix && field.name ? `${namePrefix}.${field.name}` : field.name;
      // 显式传 locale，避免 Global 仍为 zh-CN 时 react-form-antd withLocale 盖掉父级英文
      const localeProps = locale ? { locale } : {};
      const label = buildFieldLabel(field);
      const displayIndex = fieldDisplayIndex(indexMap, field);

      const element = createElement(Component, {
        key: field.id,
        name: fieldName,
        label: displayIndex != null ? label || '\u200b' : label,
        ...(displayIndex != null ? { labelRender: buildIndexedLabelRender(displayIndex) } : null),
        rule: field.rule || undefined,
        // 仅布局「占满整行」；块级选项样式走上方 isBlock，避免被 form-plus 剥掉后失效
        block: field.block || undefined,
        ...props,
        ...localeProps,
        labelTips: buildLabelTips(field.tips),
        description
      });
      return { element, path: fieldName, visibleWhen: hasVisibleWhen(field) ? field.visibleWhen : null };
    })
    .filter(Boolean);

const renderFieldElements = (fields, preview, opts) => renderFieldEntries(fields, preview, opts).map(entry => entry.element);

/** 字段含 visibleWhen 时换成 ConditionalFormInfo，否则保持普通 FormInfo */
const createFieldsFormInfo = (formInfoProps, entries, nested = [], knownNames) => {
  if (entries.some(entry => entry.visibleWhen)) {
    return createElement(ConditionalFormInfo, { ...formInfoProps, entries, nested, knownNames });
  }
  return createElement(FormInfo, { ...formInfoProps, list: [...entries.map(entry => entry.element), ...nested] });
};

const withBlockLayout = (element, forceBlock) => {
  if (!element || !forceBlock) {
    return element;
  }
  // FormInfo / List 等用 block 表示整行占位；勿覆盖 ChoiceBlock 的 schemaBlock
  if (element.type === ChoiceBlock || element.props?.schemaBlock) {
    return element;
  }
  return createElement(element.type, {
    ...element.props,
    key: element.key,
    block: true
  });
};

/** 列表子项内嵌的 FormInfo/object：表头圆角、去掉底边，压过 antd Card CSS-in-JS。
 * 不要套到嵌套 List 上，否则会干扰 form-info 的 nestDepth / nest-beyond 满宽样式。 */
const nestedListItemPartProps = {
  styles: {
    header: {
      borderBottom: 'none',
      borderRadius: 'var(--radius-default, 8px) var(--radius-default, 8px) 0 0'
    }
  },
  style: {
    borderRadius: 'var(--radius-default, 8px)',
    overflow: 'hidden'
  }
};

const isFormInfoLikeBlock = kind => kind === 'formInfo' || kind === 'object';

export const renderBlockElement = (block, preview = false, ctx = {}) => {
  const { isMobile = false, formatMessage, depth = 0, asListItem = false, locale, knownNames, submitButton } = ctx;
  if (!block || depth > MAX_BLOCK_DEPTH) {
    return null;
  }

  const indexCtx = resolveIndexContext(block, ctx);
  const nextCtx = { ...ctx, depth: depth + 1, asListItem: false, indexMap: indexCtx.indexMap, indexEnabled: indexCtx.indexEnabled };
  const fieldRenderOpts = { locale, indexMap: indexCtx.indexMap };
  const bordered = isMobile ? false : block.bordered || undefined;
  // 仅 FormInfo/object 吃列表项 Part 样式；List 等交给 form-info nestDepth
  const listItemPartProps = asListItem && isFormInfoLikeBlock(block.kind) ? nestedListItemPartProps : null;
  const indexClassName = blockHasIndexedFields(block, indexCtx.indexMap) ? style['form-info-show-index'] : null;

  const wrapConditional = element => {
    if (!element || !hasVisibleWhen(block)) {
      return element;
    }
    return createElement(
      ConditionalBlock,
      {
        key: `${block.id}-conditional`,
        visibleWhen: block.visibleWhen,
        knownNames,
        clearNames: collectBlockClearNames(block)
      },
      element
    );
  };

  const renderChildBlocks = (blocks = [], childCtx = nextCtx) => (blocks || []).map(child => renderBlockElement(child, preview, childCtx)).filter(Boolean);

  /** list.itemBlocks：object/formInfo 走 asListItem；嵌套 list 等保持 nestDepth 链路 */
  const renderItemBlocks = (blocks = []) =>
    (blocks || [])
      .map(child => {
        const childCtx = { ...nextCtx, asListItem: isFormInfoLikeBlock(child.kind) };
        return withBlockLayout(renderBlockElement(child, preview, childCtx), true);
      })
      .filter(Boolean);

  switch (block.kind) {
    case 'formInfo': {
      const entries = renderFieldEntries(block.list, preview, fieldRenderOpts);
      const nested = renderChildBlocks(block.blocks || [], nextCtx).map(node => withBlockLayout(node, true));
      return wrapConditional(
        withBlockLayout(
          createFieldsFormInfo(
            {
              key: block.id,
              title: block.title || undefined,
              subtitle: block.subtitle || undefined,
              column: block.column,
              gap: block.gap,
              bordered,
              ...(listItemPartProps || {}),
              className: resolvePartRootClassName(depth, indexClassName)
            },
            entries,
            nested,
            knownNames
          ),
          asListItem
        )
      );
    }
    case 'object': {
      const entries = renderFieldEntries(block.list, preview, { ...fieldRenderOpts, namePrefix: block.name || '' });
      const nested = renderChildBlocks(block.blocks || [], nextCtx).map(node => withBlockLayout(node, true));
      return wrapConditional(
        withBlockLayout(
          createFieldsFormInfo(
            {
              key: block.id,
              title: block.title || undefined,
              subtitle: block.subtitle || undefined,
              column: block.column,
              gap: block.gap,
              bordered,
              ...(listItemPartProps || {}),
              className: resolvePartRootClassName(depth, indexClassName)
            },
            entries,
            nested,
            knownNames
          ),
          asListItem
        )
      );
    }
    case 'list': {
      const fields = renderFieldElements(block.list, preview, fieldRenderOpts);
      const nested = renderItemBlocks(block.itemBlocks || []);
      return wrapConditional(
        withBlockLayout(
          createElement(List, {
            key: block.id,
            name: block.name,
            title: block.title || undefined,
            important: block.important || undefined,
            bordered,
            className: resolvePartRootClassName(depth, indexClassName),
            maxLength: block.maxLength,
            minLength: block.minLength,
            ...(block.addText ? { addText: block.addText } : {}),
            ...(typeof block.itemTitle === 'function' || block.itemTitle ? { itemTitle: block.itemTitle } : {}),
            list: [...fields, ...nested]
          }),
          asListItem
        )
      );
    }
    case 'tableList': {
      const fields = renderFieldElements(block.list, preview, fieldRenderOpts);
      return wrapConditional(
        withBlockLayout(
          createElement(TableList, {
            key: block.id,
            name: block.name,
            title: block.title || undefined,
            bordered,
            maxLength: block.maxLength,
            minLength: block.minLength,
            ...(block.addText ? { addText: block.addText } : {}),
            list: fields,
            ...(listItemPartProps || {}),
            className: resolvePartRootClassName(depth, indexClassName)
          }),
          asListItem
        )
      );
    }
    case 'editableList': {
      const fields = renderFieldElements(block.list, preview, fieldRenderOpts);
      const nested = renderItemBlocks(block.itemBlocks || []);
      return wrapConditional(
        withBlockLayout(
          createElement(EditableList, {
            key: block.id,
            name: block.name,
            title: block.title || undefined,
            bordered,
            className: resolvePartRootClassName(depth, indexClassName),
            column: block.column,
            maxLength: block.maxLength,
            minLength: block.minLength,
            ...(block.addPosition ? { addPosition: block.addPosition } : {}),
            ...(block.addText ? { addText: block.addText } : {}),
            ...(typeof block.itemTitle === 'function' || block.itemTitle ? { itemTitle: block.itemTitle } : {}),
            list: [...fields, ...nested]
          }),
          asListItem
        )
      );
    }
    case 'multiField': {
      const FieldComponent = getFieldComponent(block.fieldType);
      if (!FieldComponent) {
        return null;
      }
      return wrapConditional(
        withBlockLayout(
          createElement(MultiField, {
            key: block.id,
            name: block.name,
            label: block.label,
            field: FieldComponent,
            block: block.block || undefined,
            ...(block.addText ? { addText: block.addText } : {})
          }),
          asListItem
        )
      );
    }
    case 'matrixScale': {
      const FieldComponent = getFieldComponent(block.fieldType || 'RadioGroup');
      if (!FieldComponent) {
        return null;
      }
      const layout = resolveMatrixLayout(block);
      return wrapConditional(
        withBlockLayout(
          createElement(MatrixScale, {
            key: block.id,
            name: block.name,
            title: block.title || undefined,
            rowTitle: block.rowTitle || undefined,
            ...(block.rowTitleWidth != null && block.rowTitleWidth !== '' ? { rowTitleWidth: block.rowTitleWidth } : null),
            bordered,
            field: FieldComponent,
            rule: block.rule || undefined,
            rows: block.rows || [],
            ...(layout === 'options' ? { options: block.options || [] } : null),
            ...(layout === 'columns' ? { columns: block.columns || [] } : null),
            ...(listItemPartProps || {}),
            className: resolvePartRootClassName(depth),
            ...(locale ? { locale } : {})
          }),
          asListItem
        )
      );
    }
    case 'steps': {
      const isFocusSteps = block.stepsStyle === 'focus';
      // 每步独立作用域；步内嵌套子模块连续编号
      const blockShowIndex = !!block.showIndex;
      return wrapConditional(
        withBlockLayout(
          createElement(isFocusSteps ? FocusSteps : Steps, {
            key: block.id,
            title: block.title || undefined,
            subtitle: block.subtitle || undefined,
            bordered,
            className: resolvePartRootClassName(depth),
            // 最后一步右侧提交：复用表单 SubmitButton；showLastSubmit 控制（兼容旧 autoStep / advanceOnSubmit）
            ...(submitButton && block.showLastSubmit !== false && block.advanceOnSubmit !== false && block.autoStep !== false ? { submitButton } : null),
            ...(isFocusSteps ? { formatMessage } : null),
            prevIcon: createElement(ArrowLeftOutlined),
            nextIcon: createElement(ArrowRightOutlined),
            items: (block.items || []).map(step => {
              const stepIndexCtx = resolveStepIndexContext(step, blockShowIndex);
              const stepCtx = { ...nextCtx, indexMap: stepIndexCtx.indexMap, indexEnabled: stepIndexCtx.indexEnabled };
              const entries = renderFieldEntries(step.list, preview, { locale, indexMap: stepIndexCtx.indexMap });
              const nested = renderChildBlocks(step.blocks || [], stepCtx);
              const fieldNames = [...(step.list || []).filter(field => field && !field.hidden && field.name).map(field => field.name), ...collectBlockFieldNames(step.blocks || [])];
              const hasConditional = entries.some(entry => entry.visibleWhen);
              const stepIndexClassName = stepIndexCtx.indexEnabled ? style['form-info-show-index'] : null;
              if (nested.length || hasConditional) {
                return {
                  key: step.id,
                  title: step.title,
                  column: step.column,
                  gap: block.gap,
                  fieldNames,
                  children: createElement(
                    Fragment,
                    { key: `${step.id}-body` },
                    entries.length ? createFieldsFormInfo({ key: `${step.id}-fields`, column: step.column, gap: block.gap, className: stepIndexClassName }, entries, [], knownNames) : null,
                    ...nested
                  )
                };
              }
              return {
                key: step.id,
                title: step.title,
                column: step.column,
                gap: block.gap,
                list: entries.map(entry => entry.element),
                className: stepIndexClassName,
                fieldNames
              };
            })
          }),
          asListItem
        )
      );
    }
    case 'choice':
      return wrapConditional(
        withBlockLayout(
          createElement(ChoiceBlock, {
            key: block.id,
            schemaBlock: block,
            preview,
            isMobile,
            isPartRoot: depth === 0,
            formatMessage,
            renderOptionContent: option => {
              const nodes = [];
              if ((option.list || []).length) {
                const optionIndexClassName = (option.list || []).some(field => fieldDisplayIndex(indexCtx.indexMap, field) != null) ? style['form-info-show-index'] : null;
                nodes.push(
                  createFieldsFormInfo(
                    { key: `${option.id}-fields`, column: block.column || 2, gap: block.gap, className: optionIndexClassName },
                    renderFieldEntries(option.list, preview, { locale, indexMap: indexCtx.indexMap }),
                    [],
                    knownNames
                  )
                );
              }
              nodes.push(...renderChildBlocks(option.blocks || [], nextCtx));
              return nodes.filter(Boolean);
            }
          }),
          asListItem
        )
      );
    default:
      return null;
  }
};

export const renderSchemaInner = (schema, { preview = false, className, bodyClassName, isMobile = false, formatMessage, locale, children, actionNode, submitButton } = {}) => {
  const normalized = normalizeSchema(schema);
  const blocks = normalized.blocks || [];
  const knownNames = collectTriggerNames(normalized);
  const contentChildren = blocks.map(block => renderBlockElement(block, preview, { isMobile, formatMessage, locale, knownNames, submitButton })).filter(Boolean);

  if (!contentChildren.length && !children && !actionNode) {
    return null;
  }

  const body = createElement('div', { className: [style['schema-body'], bodyClassName].filter(Boolean).join(' ') }, ...contentChildren, children);
  const content = createElement(Fragment, null, body, actionNode || null);

  return className ? createElement('div', { className }, content) : content;
};

export const renderSchemaContent = (schema, { preview = false, formProps = {}, className, bodyClassName, isMobile = false, formatMessage, locale, children, actionNode, submitButton } = {}) => {
  const normalized = normalizeSchema(schema);
  const blocks = normalized.blocks || [];
  const knownNames = collectTriggerNames(normalized);
  const contentChildren = blocks.map(block => renderBlockElement(block, preview, { isMobile, formatMessage, locale, knownNames, submitButton })).filter(Boolean);

  if (!contentChildren.length && !children) {
    return null;
  }

  const formClassName = [style['schema-form'], formProps.className, className].filter(Boolean).join(' ');

  return createElement(
    Form,
    {
      ...formProps,
      rules: { ...createLocalizedRules(formatMessage), ...formProps.rules },
      className: formClassName
    },
    createElement('div', { className: [style['schema-body'], bodyClassName].filter(Boolean).join(' ') }, ...contentChildren, children),
    actionNode || null
  );
};

export default renderSchemaContent;
