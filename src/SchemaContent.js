import { Fragment } from 'react';
import { Empty } from 'antd';
import { CheckOutlined } from '@ant-design/icons';
import { useIntl } from '@kne/react-intl';
import { useIsMobile } from '@kne/responsive-utils';
import InfoPage from '@kne/info-page';
import withLocale from './withLocale';
import { formatFieldDisplayValue } from './formatDisplayValue';
import { MAX_BLOCK_DEPTH, hasRenderableContent, normalizeSchema, resolveMatrixLayout, supportsItemBlocks } from './schema';
import { localizeSchema } from './localeText';
import { collectTriggerNames, evaluateVisibleWhen } from './fieldCondition';
import { fieldDisplayIndex, resolveIndexContext, resolveStepIndexContext } from './fieldIndex';
import style from './style.module.scss';

const isMatrixChoiceSelected = (cellValue, optionValue) => {
  if (Array.isArray(cellValue)) {
    return cellValue.some(item => item === optionValue || (item && typeof item === 'object' && (item.value === optionValue || item.id === optionValue)));
  }
  if (cellValue && typeof cellValue === 'object') {
    return cellValue.value === optionValue || cellValue.id === optionValue;
  }
  return cellValue === optionValue;
};

/** 只读矩阵：对齐填写态 MatrixScale 的表头 + 行列网格，而不是摊成普通字段列表 */
const renderMatrixScaleContent = (block, matrixData, formatMessage, isMobile) => {
  const layout = resolveMatrixLayout(block);
  const fieldType = block.fieldType || 'RadioGroup';
  const rows = (block.rows || []).filter(row => row && row.name != null && String(row.name).trim());
  if (!rows.length) {
    return null;
  }

  const emptyText = formatMessage({ id: 'schemaContentEmptyValue' });
  const rowTitle = block.rowTitle || '';
  const rowTitleWidthPx = (() => {
    const n = Number(block.rowTitleWidth);
    return !Number.isNaN(n) && n > 0 ? n : 160;
  })();
  const matrixTitleStyle = { '--matrix-scale-title-width': `${rowTitleWidthPx}px` };

  if (layout === 'options') {
    const options = (block.options || []).filter(option => option && (option.value != null || option.label != null));
    const optionCount = Math.max(options.length, 1);
    const formatRowValue = rowValue =>
      formatFieldValue(
        {
          type: fieldType,
          props: { options: block.options || [] }
        },
        rowValue,
        formatMessage
      ) || emptyText;

    if (isMobile || !options.length) {
      return (
        <div className={[style['schema-content-matrix'], style['is-mobile']].join(' ')}>
          {rows.map(row => {
            const rowName = String(row.name).trim();
            return (
              <div key={rowName} className={style['schema-content-matrix-mobile-row']}>
                <div className={style['schema-content-matrix-mobile-label']}>{row.label || rowName}</div>
                <div className={style['schema-content-matrix-mobile-value']}>{formatRowValue(matrixData?.[rowName])}</div>
              </div>
            );
          })}
        </div>
      );
    }

    return (
      <div className={[style['schema-content-matrix'], style['is-choice']].join(' ')}>
        <div className={style['schema-content-matrix-inner']} style={{ ...matrixTitleStyle, '--matrix-scale-option-count': optionCount }}>
          <div className={style['schema-content-matrix-header']}>
            <div className={style['schema-content-matrix-row-title']}>{rowTitle}</div>
            {options.map(option => (
              <div key={String(option.value)} className={style['schema-content-matrix-option-title']}>
                {option.label ?? String(option.value)}
              </div>
            ))}
          </div>
          {rows.map(row => {
            const rowName = String(row.name).trim();
            const rowValue = matrixData?.[rowName];
            return (
              <div key={rowName} className={style['schema-content-matrix-row']}>
                <div className={style['schema-content-matrix-row-label']}>{row.label || rowName}</div>
                {options.map(option => {
                  const selected = isMatrixChoiceSelected(rowValue, option.value);
                  return (
                    <div key={String(option.value)} className={[style['schema-content-matrix-cell'], selected ? style['is-selected'] : null].filter(Boolean).join(' ')}>
                      {selected ? <CheckOutlined /> : null}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (layout === 'columns') {
    const columns = (block.columns || []).filter(column => column && column.name != null && String(column.name).trim());
    const optionCount = Math.max(columns.length, 1);
    const formatCell = value =>
      formatFieldValue(
        {
          type: fieldType,
          props: {}
        },
        value,
        formatMessage
      ) || emptyText;

    if (isMobile || !columns.length) {
      return (
        <div className={[style['schema-content-matrix'], style['is-mobile']].join(' ')}>
          {rows.map(row => {
            const rowName = String(row.name).trim();
            const rowData = matrixData?.[rowName] || {};
            return (
              <div key={rowName} className={style['schema-content-matrix-mobile-row']}>
                <div className={style['schema-content-matrix-mobile-label']}>{row.label || rowName}</div>
                {columns.length
                  ? columns.map(column => {
                      const columnName = String(column.name).trim();
                      return (
                        <div key={columnName} className={style['schema-content-matrix-mobile-cell']}>
                          <span className={style['schema-content-matrix-mobile-cell-label']}>{column.label || columnName}：</span>
                          <span>{formatCell(rowData?.[columnName])}</span>
                        </div>
                      );
                    })
                  : null}
              </div>
            );
          })}
        </div>
      );
    }

    return (
      <div className={style['schema-content-matrix']}>
        <div className={style['schema-content-matrix-inner']} style={{ ...matrixTitleStyle, '--matrix-scale-option-count': optionCount }}>
          <div className={style['schema-content-matrix-header']}>
            <div className={style['schema-content-matrix-row-title']}>{rowTitle}</div>
            {columns.map(column => (
              <div key={String(column.name)} className={style['schema-content-matrix-option-title']}>
                {column.label || String(column.name)}
              </div>
            ))}
          </div>
          {rows.map(row => {
            const rowName = String(row.name).trim();
            const rowData = matrixData?.[rowName] || {};
            return (
              <div key={rowName} className={[style['schema-content-matrix-row'], style['is-cells']].join(' ')}>
                <div className={style['schema-content-matrix-row-label']}>{row.label || rowName}</div>
                {columns.map(column => {
                  const columnName = String(column.name).trim();
                  return (
                    <div key={columnName} className={style['schema-content-matrix-cell']}>
                      {formatCell(rowData?.[columnName])}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // field：每行一个值，仍保留行标题列的矩阵观感
  return (
    <div className={[style['schema-content-matrix'], isMobile ? style['is-mobile'] : null].filter(Boolean).join(' ')}>
      {isMobile ? (
        rows.map(row => {
          const rowName = String(row.name).trim();
          const text =
            formatFieldValue(
              {
                type: fieldType,
                props: {}
              },
              matrixData?.[rowName],
              formatMessage
            ) || emptyText;
          return (
            <div key={rowName} className={style['schema-content-matrix-mobile-row']}>
              <div className={style['schema-content-matrix-mobile-label']}>{row.label || rowName}</div>
              <div className={style['schema-content-matrix-mobile-value']}>{text}</div>
            </div>
          );
        })
      ) : (
        <div className={style['schema-content-matrix-inner']} style={{ ...matrixTitleStyle, '--matrix-scale-option-count': 1 }}>
          {rowTitle ? (
            <div className={style['schema-content-matrix-header']}>
              <div className={style['schema-content-matrix-row-title']}>{rowTitle}</div>
              <div className={style['schema-content-matrix-option-title']} />
            </div>
          ) : null}
          {rows.map(row => {
            const rowName = String(row.name).trim();
            const text =
              formatFieldValue(
                {
                  type: fieldType,
                  props: {}
                },
                matrixData?.[rowName],
                formatMessage
              ) || emptyText;
            return (
              <div key={rowName} className={[style['schema-content-matrix-row'], style['is-cells']].join(' ')}>
                <div className={style['schema-content-matrix-row-label']}>{row.label || rowName}</div>
                <div className={style['schema-content-matrix-cell']}>{text}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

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
const renderFieldsContent = (fields, data, formatMessage, column, { indexMap = null, isFieldVisible } = {}) => {
  const list = (fields || [])
    .filter(field => field && !field.hidden && field.name && (!isFieldVisible || isFieldVisible(field)))
    .map(field => {
      const baseLabel = field.label || field.name;
      const displayIndex = fieldDisplayIndex(indexMap, field);
      const label = displayIndex != null ? `${displayIndex}. ${baseLabel}` : baseLabel;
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
  // 只有列表自身没有字段、首个子块即项头时才借用其标题；否则会把「时间窗口」等子块标题误当成项标题
  const head = (block.list || []).length ? null : (block.itemBlocks || [])[0];
  if (head && (head.title || head.label)) {
    return { title: head.title || head.label, titleFromItemBlockId: head.id };
  }
  return { title: formatMessage({ id: 'schemaContentItemIndex' }, { index: index + 1 }), titleFromItemBlockId: null };
};

const renderBlock = (block, data, ctx) => {
  const { formatMessage, isMobile, depth = 0, isFieldVisible, isBlockVisible } = ctx;
  if (!block || depth > MAX_BLOCK_DEPTH) {
    return null;
  }
  if (isBlockVisible && !isBlockVisible(block)) {
    return null;
  }

  const indexCtx = resolveIndexContext(block, ctx);
  const nextCtx = { ...ctx, depth: depth + 1, indexMap: indexCtx.indexMap, indexEnabled: indexCtx.indexEnabled };
  const bordered = isMobile ? false : block.bordered || undefined;
  const partProps = {
    key: block.id,
    title: block.title || block.label || undefined,
    subtitle: block.subtitle || undefined,
    bordered,
    className: depth === 0 ? InfoPage.partRootClassName : undefined
  };
  const fieldIndexOpts = { indexMap: indexCtx.indexMap, isFieldVisible };

  switch (block.kind) {
    case 'formInfo': {
      return (
        <InfoPage.Part {...partProps}>
          {renderFieldsContent(block.list, data, formatMessage, block.column, fieldIndexOpts)}
          {renderBlockList(block.blocks, data, nextCtx)}
        </InfoPage.Part>
      );
    }
    case 'object': {
      const name = block.name != null && String(block.name).trim() ? String(block.name).trim() : '';
      const nestedData = name ? getByPath(data, name) || {} : data;
      return (
        <InfoPage.Part {...partProps}>
          {renderFieldsContent(block.list, nestedData, formatMessage, block.column, fieldIndexOpts)}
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
          {rows.length ? (
            <div className={style['schema-content-list-items']}>
              {rows.map((item, index) => {
                const { title: itemTitle, titleFromItemBlockId } = resolveListItemTitle(block, item || {}, index, formatMessage);
                // 标题已提到列表项头部，原 itemBlock 只剩字段：去掉边框，避免留下无标题空框
                const itemBlocks =
                  supportsItemBlocks(block.kind) && titleFromItemBlockId
                    ? (block.itemBlocks || []).map(child => (child && child.id === titleFromItemBlockId ? { ...child, title: undefined, label: undefined, bordered: false } : child))
                    : block.itemBlocks;
                return (
                  <InfoPage.Part key={`${block.id}-${index}`} className={style['schema-content-list-item']} title={itemTitle} bordered={false}>
                    {renderFieldsContent(block.list, item || {}, formatMessage, 2, fieldIndexOpts)}
                    {supportsItemBlocks(block.kind) ? renderBlockList(itemBlocks, item || {}, nextCtx) : null}
                  </InfoPage.Part>
                );
              })}
            </div>
          ) : (
            formatMessage({ id: 'schemaContentEmptyValue' })
          )}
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
    case 'matrixScale': {
      const name = block.name != null && String(block.name).trim() ? String(block.name).trim() : '';
      if (!name) {
        return null;
      }
      const matrixData = getByPath(data, name) || {};
      const content = renderMatrixScaleContent(block, matrixData, formatMessage, isMobile);
      const title = block.title || block.label || undefined;
      // 矩阵表头已展示 rowTitle，Part 副标题不再重复挂它
      const subtitle = block.subtitle || undefined;
      if (!content && !title && !subtitle) {
        return null;
      }
      return (
        <InfoPage.Part {...partProps} title={title} subtitle={subtitle}>
          {content}
        </InfoPage.Part>
      );
    }
    case 'steps': {
      const items = block.items || [];
      const total = items.length;
      const isFocus = block.stepsStyle === 'focus';
      const blockShowIndex = !!block.showIndex;
      return (
        <div key={block.id} className={style['schema-content-steps']}>
          {items.map((step, index) => {
            const stepTitle = step.title || formatMessage({ id: 'untitledStep' }, { index: index + 1 });
            const stepIndexCtx = resolveStepIndexContext(step, blockShowIndex);
            const stepCtx = { ...nextCtx, indexMap: stepIndexCtx.indexMap, indexEnabled: stepIndexCtx.indexEnabled };
            const body = (
              <>
                {renderFieldsContent(step.list, data, formatMessage, step.column || 1, { indexMap: stepIndexCtx.indexMap, isFieldVisible })}
                {renderBlockList(step.blocks, data, stepCtx)}
              </>
            );
            if (isFocus) {
              return (
                <section key={step.id || index} className={style['schema-content-step']}>
                  <div className={style['steps-focus-header']}>
                    <div className={style['steps-focus-meta']}>
                      <span className={style['steps-focus-count']}>
                        <span className={style['steps-focus-count-current']}>{String(index + 1).padStart(2, '0')}</span>
                        <span className={style['steps-focus-count-total']}>/ {String(total).padStart(2, '0')}</span>
                      </span>
                    </div>
                    <div className={style['steps-focus-title']}>{stepTitle}</div>
                    {step.subtitle ? <div className={style['schema-content-step-subtitle']}>{step.subtitle}</div> : null}
                  </div>
                  <div className={style['schema-content-step-body']}>{body}</div>
                </section>
              );
            }
            return (
              <InfoPage.Part key={step.id || index} title={stepTitle} subtitle={step.subtitle || undefined} bordered={bordered}>
                {body}
              </InfoPage.Part>
            );
          })}
        </div>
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
              {renderFieldsContent(option.list, data, formatMessage, block.column, fieldIndexOpts)}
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
  const isBlockVisible = block => evaluateVisibleWhen(block.visibleWhen, rootData, knownNames);
  const children = renderBlockList(normalized.blocks, rootData, { formatMessage, isMobile, depth: 0, isFieldVisible, isBlockVisible });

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
