import { Fragment } from 'react';
import { Empty } from 'antd';
import { useIntl } from '@kne/react-intl';
import { useIsMobile } from '@kne/responsive-utils';
import InfoPage from '@kne/info-page';
import withLocale from './withLocale';
import { formatFieldDisplayValue } from './formatDisplayValue';
import { MAX_BLOCK_DEPTH, hasRenderableContent, normalizeSchema, supportsItemBlocks } from './schema';
import { localizeSchema } from './localeText';
import { collectTriggerNames, evaluateVisibleWhen } from './fieldCondition';
import style from './style.module.scss';

const getByPath = (data, path) => {
  if (data == null || path == null || path === '') {
    return data;
  }
  return String(path)
    .split('.')
    .reduce((acc, key) => (acc == null ? acc : acc[key]), data);
};

const resolveChoiceSelectorName = block => {
  if (block.selectorName != null && String(block.selectorName).trim()) {
    return String(block.selectorName).trim();
  }
  if (block.discriminator?.propertyName) {
    return String(block.discriminator.propertyName).trim();
  }
  return `__choice_${block.id}`;
};

const formatFieldValue = (field, value, formatMessage) => formatFieldDisplayValue(field, value, { formatMessage });

/**
 * 问卷题干往往很长：不用 InfoPage Content 的横向 label 列宽对齐（minWidth），
 * 改为 label 在上、值在下，避免窄栏（如弹窗双栏预览）被撑乱。
 */
const renderFieldsContent = (fields, data, formatMessage, column, { showIndex = false, isFieldVisible } = {}) => {
  const list = (fields || [])
    .filter(field => field && !field.hidden && field.name && (!isFieldVisible || isFieldVisible(field)))
    .map((field, index) => {
      const baseLabel = field.label || field.name;
      const label = showIndex ? `${index + 1}. ${baseLabel}` : baseLabel;
      return {
        label,
        content: formatFieldValue(field, getByPath(data, field.name), formatMessage),
        block: field.block === true
      };
    });

  if (!list.length) {
    return null;
  }

  const cols = Math.max(1, Number(column) || 2);

  return (
    <div className={style['schema-content-fields']} style={{ '--schema-content-cols': cols }}>
      {list.map((item, index) => (
        <div key={index} className={[style['schema-content-field'], item.block ? style['schema-content-field-block'] : null].filter(Boolean).join(' ')}>
          {item.label ? <div className={style['schema-content-field-label']}>{item.label}：</div> : null}
          <div className={style['schema-content-field-value']}>{item.content}</div>
        </div>
      ))}
    </div>
  );
};

const renderBlockList = (blocks, data, ctx) => (blocks || []).map(block => renderBlock(block, data, ctx)).filter(Boolean);

/** 列表项标题：优先 itemTitle，其次首个带标题的 itemBlock（与填写态 List 常见结构对齐），避免只显示「第 N 项」 */
const resolveListItemTitle = (block, item, index, formatMessage) => {
  if (typeof block.itemTitle === 'function') {
    try {
      const title = block.itemTitle({ index, data: item });
      if (title != null && title !== '') {
        return { title, titleFromItemBlockId: null };
      }
    } catch (e) {
      // ignore bad itemTitle
    }
  }
  const head = (block.itemBlocks || []).find(child => child && (child.title || child.label));
  if (head) {
    return { title: head.title || head.label, titleFromItemBlockId: head.id };
  }
  return { title: formatMessage({ id: 'schemaContentItemIndex' }, { index: index + 1 }), titleFromItemBlockId: null };
};

const renderBlock = (block, data, ctx) => {
  const { formatMessage, isMobile, depth = 0, isFieldVisible } = ctx;
  if (!block || depth > MAX_BLOCK_DEPTH) {
    return null;
  }

  const nextCtx = { ...ctx, depth: depth + 1 };
  const bordered = isMobile ? false : block.bordered || undefined;
  const partProps = {
    key: block.id,
    title: block.title || block.label || undefined,
    subtitle: block.subtitle || undefined,
    bordered,
    className: depth === 0 ? InfoPage.partRootClassName : undefined
  };

  switch (block.kind) {
    case 'formInfo': {
      return (
        <InfoPage.Part {...partProps}>
          {renderFieldsContent(block.list, data, formatMessage, block.column, { showIndex: !!block.showIndex, isFieldVisible })}
          {renderBlockList(block.blocks, data, nextCtx)}
        </InfoPage.Part>
      );
    }
    case 'object': {
      const name = block.name != null && String(block.name).trim() ? String(block.name).trim() : '';
      const nestedData = name ? getByPath(data, name) || {} : data;
      return (
        <InfoPage.Part {...partProps}>
          {renderFieldsContent(block.list, nestedData, formatMessage, block.column, { isFieldVisible })}
          {renderBlockList(block.blocks, nestedData, nextCtx)}
        </InfoPage.Part>
      );
    }
    case 'list':
    case 'tableList':
    case 'editableList': {
      const name = block.name != null && String(block.name).trim() ? String(block.name).trim() : '';
      const items = name ? getByPath(data, name) : null;
      const rows = Array.isArray(items) ? items : [];
      return (
        <InfoPage.Part {...partProps}>
          {rows.length
            ? rows.map((item, index) => {
                const { title: itemTitle, titleFromItemBlockId } = resolveListItemTitle(block, item || {}, index, formatMessage);
                const itemBlocks =
                  supportsItemBlocks(block.kind) && titleFromItemBlockId ? (block.itemBlocks || []).map(child => (child && child.id === titleFromItemBlockId ? { ...child, title: undefined, label: undefined } : child)) : block.itemBlocks;
                return (
                  <InfoPage.Part key={`${block.id}-${index}`} title={itemTitle} bordered={false}>
                    {renderFieldsContent(block.list, item || {}, formatMessage, 2)}
                    {supportsItemBlocks(block.kind) ? renderBlockList(itemBlocks, item || {}, nextCtx) : null}
                  </InfoPage.Part>
                );
              })
            : formatMessage({ id: 'schemaContentEmptyValue' })}
        </InfoPage.Part>
      );
    }
    case 'multiField': {
      const name = block.name != null && String(block.name).trim() ? String(block.name).trim() : '';
      const values = name ? getByPath(data, name) : null;
      const itemField = {
        type: block.fieldType || 'Input',
        label: block.label,
        props: {}
      };
      const content = Array.isArray(values) ? values.map(item => formatFieldValue(itemField, item, formatMessage)).join('、') : formatFieldValue(itemField, values, formatMessage);
      return (
        <InfoPage.Part {...partProps}>
          <div className={style['schema-content-fields']} style={{ '--schema-content-cols': 1 }}>
            <div className={[style['schema-content-field'], style['schema-content-field-block']].join(' ')}>
              {block.label || block.name ? <div className={style['schema-content-field-label']}>{(block.label || block.name) + '：'}</div> : null}
              <div className={style['schema-content-field-value']}>{content}</div>
            </div>
          </div>
        </InfoPage.Part>
      );
    }
    case 'steps': {
      return (
        <Fragment key={block.id}>
          {(block.items || []).map(step => (
            <InfoPage.Part key={step.id} title={step.title || undefined} bordered={bordered}>
              {renderFieldsContent(step.list, data, formatMessage, step.column || 2, { isFieldVisible })}
              {renderBlockList(step.blocks, data, nextCtx)}
            </InfoPage.Part>
          ))}
        </Fragment>
      );
    }
    case 'choice': {
      const selectorName = resolveChoiceSelectorName(block);
      const selectorValue = block.selectorInData === false ? undefined : getByPath(data, selectorName);
      const selectedIds = block.mode === 'multiple' ? (Array.isArray(selectorValue) ? selectorValue.map(String) : []) : selectorValue != null && selectorValue !== '' ? [String(selectorValue)] : [];
      const options = block.options || [];
      const visibleOptions = selectedIds.length ? options.filter(option => selectedIds.includes(String(option.id))) : [];

      return (
        <InfoPage.Part {...partProps}>
          {visibleOptions.map(option => (
            <InfoPage.Part key={option.id} title={option.title || undefined} bordered={false}>
              {renderFieldsContent(option.list, data, formatMessage, block.column, { isFieldVisible })}
              {renderBlockList(option.blocks, data, nextCtx)}
            </InfoPage.Part>
          ))}
        </InfoPage.Part>
      );
    }
    default:
      return null;
  }
};

const SchemaContentInnerView = ({ schema, data, className, languages }) => {
  const { formatMessage, locale } = useIntl();
  const isMobile = useIsMobile();
  const normalized = normalizeSchema(localizeSchema(schema, locale, languages));
  const rootData = data || {};
  const knownNames = collectTriggerNames(normalized);
  // 条件按提交数据根路径判断（object 内字段同样用完整路径）
  const isFieldVisible = field => evaluateVisibleWhen(field.visibleWhen, rootData, knownNames);
  const children = renderBlockList(normalized.blocks, rootData, { formatMessage, isMobile, depth: 0, isFieldVisible });

  if (!children.length) {
    return null;
  }

  if (className) {
    return <div className={className}>{children}</div>;
  }

  return <Fragment>{children}</Fragment>;
};

export const SchemaContentInner = withLocale(SchemaContentInnerView);

const SchemaContent = withLocale(({ schema, data, className, empty, languages }) => {
  const { formatMessage, locale } = useIntl();
  const normalized = normalizeSchema(localizeSchema(schema, locale, languages));
  const emptyNode = empty !== undefined ? empty : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={formatMessage({ id: 'schemaContentEmpty' })} />;

  if (data == null || !hasRenderableContent(normalized)) {
    return emptyNode;
  }

  return (
    <InfoPage className={[style['schema-content'], className].filter(Boolean).join(' ')}>
      <SchemaContentInnerView schema={normalized} data={data} />
    </InfoPage>
  );
});

export default SchemaContent;
