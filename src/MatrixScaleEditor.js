import { useCallback, useEffect, useRef } from 'react';
import { Button, Flex, Input, InputNumber, Space, Typography } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { useIntl } from '@kne/react-intl';
import { createDataKey, resolveMatrixLayout } from './schema';
import style from './style.module.scss';

const { Text, Title } = Typography;

const createRowKey = () => createDataKey('mrow');
const createColKey = () => createDataKey('mcol');
const createOptKey = () => createDataKey('mopt');

export const createEmptyMatrixRow = () => ({
  _key: createRowKey(),
  label: '',
  name: createDataKey('row')
});

export const createEmptyMatrixColumn = () => ({
  _key: createColKey(),
  label: '',
  name: createDataKey('col'),
  span: 1
});

export const createEmptyMatrixOption = () => ({
  _key: createOptKey(),
  label: '',
  value: '',
  span: 1
});

const ensureKeys = (list = [], createKey) =>
  list.map(item => ({
    ...item,
    _key: item._key || createKey()
  }));

const hasMissingKey = (list = []) => list.some(item => !item?._key);

const getItemSpan = item => {
  const raw = item?.span ?? item?.ratio;
  if (raw == null || raw === '') {
    return 1;
  }
  const n = Number(raw);
  return !Number.isNaN(n) && n > 0 ? n : 1;
};

const getItemMin = item => {
  if (item?.min == null || item.min === '') {
    return null;
  }
  const n = Number(item.min);
  return !Number.isNaN(n) && n > 0 ? n : null;
};

/** 勿在此用 FormInfo：模块列不在 Form 内，FormInfo→FieldList 会读不到 openApiRef */
const EditorSection = ({ title, tip, children }) => (
  <div className={style['columns-editor']}>
    {title ? (
      <Title level={5} className={style['matrix-scale-editor-title']}>
        {title}
      </Title>
    ) : null}
    {children}
    {tip ? (
      <Space size={4} className={style['options-tip']}>
        {tip}
      </Space>
    ) : null}
  </div>
);

/** 列比例 + 最小宽：与 table-view 一致，写入 span / min */
const ColumnLayoutInputs = ({ item, onPatch, formatMessage }) => (
  <>
    <InputNumber
      className={style['matrix-scale-span-input']}
      min={1}
      max={24}
      precision={0}
      value={getItemSpan(item)}
      prefix={<span className={style['matrix-scale-input-affix']}>{formatMessage({ id: 'matrixScaleColumnSpanShort' })}</span>}
      title={formatMessage({ id: 'matrixScaleColumnSpan' })}
      onChange={value => onPatch({ span: value == null || value < 1 ? 1 : value, ratio: undefined })}
    />
    <InputNumber
      className={style['matrix-scale-min-input']}
      min={40}
      max={800}
      precision={0}
      value={getItemMin(item)}
      prefix={<span className={style['matrix-scale-input-affix']}>{formatMessage({ id: 'matrixScaleColumnMinShort' })}</span>}
      suffix={<span className={style['matrix-scale-input-affix']}>{formatMessage({ id: 'matrixScaleColumnMinUnit' })}</span>}
      title={formatMessage({ id: 'matrixScaleColumnMin' })}
      placeholder="—"
      onChange={value => onPatch({ min: value == null || value < 1 ? undefined : value })}
    />
  </>
);

const LabelNameRows = ({ title, tip, list, onChange, createEmpty, createKey, labelPlaceholder, namePlaceholder, addText, withColumnLayout, allowEmpty }) => {
  const { formatMessage } = useIntl();
  useEffect(() => {
    if (!list.length) {
      if (!allowEmpty) {
        onChange([createEmpty()]);
      }
      return;
    }
    if (hasMissingKey(list)) {
      onChange(ensureKeys(list, createKey));
    }
  }, [list, onChange, createEmpty, createKey, allowEmpty]);

  const rows = list.length ? list : [];

  const updateItem = (index, patch) => {
    onChange(rows.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  };

  return (
    <EditorSection title={title} tip={tip}>
      <div className={style['options-list']}>
        {rows.map((item, index) => (
          <Flex key={item._key || `row-${index}`} gap={8} wrap="wrap" align="start" className={[style['options-row'], style['matrix-scale-options-row'], withColumnLayout ? style['has-column-layout'] : null].filter(Boolean).join(' ')}>
            <Input value={item.label || ''} placeholder={labelPlaceholder} onChange={e => updateItem(index, { label: e.target.value })} />
            <Input value={item.name || ''} placeholder={namePlaceholder} onChange={e => updateItem(index, { name: e.target.value })} />
            {withColumnLayout ? <ColumnLayoutInputs item={item} onPatch={patch => updateItem(index, patch)} formatMessage={formatMessage} /> : null}
            <Button
              type="text"
              danger
              className={style['icon-square-btn-sm']}
              icon={<DeleteOutlined />}
              disabled={!allowEmpty && rows.length <= 1}
              onClick={() => {
                const next = rows.filter((_, i) => i !== index);
                onChange(next.length || allowEmpty ? next : [createEmpty()]);
              }}
            />
          </Flex>
        ))}
      </div>
      <Button type="dashed" block icon={<PlusOutlined />} onClick={() => onChange([...rows, createEmpty()])}>
        {addText}
      </Button>
    </EditorSection>
  );
};

const MatrixOptionsEditor = ({ value = [], onChange }) => {
  const { formatMessage } = useIntl();

  useEffect(() => {
    if (!value.length) {
      onChange([createEmptyMatrixOption()]);
      return;
    }
    if (hasMissingKey(value)) {
      onChange(ensureKeys(value, createOptKey));
    }
  }, [value, onChange]);

  const rows = value.length ? value : [];

  const updateItem = (index, patch) => {
    onChange(rows.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  };

  return (
    <EditorSection title={formatMessage({ id: 'matrixScaleOptionsTitle' })} tip={formatMessage({ id: 'matrixScaleColumnLayoutHint' })}>
      <div className={style['options-list']}>
        {rows.map((item, index) => (
          <Flex key={item._key || `opt-${index}`} gap={8} wrap="wrap" align="start" className={`${style['options-row']} ${style['matrix-scale-options-row']} ${style['has-column-layout']}`}>
            <Input
              value={item.label || ''}
              placeholder={formatMessage({ id: 'optionLabelPlaceholder' })}
              onChange={e => {
                const label = e.target.value;
                const patch = { label };
                if (!item.value || item.value === item.label) {
                  patch.value = label;
                }
                updateItem(index, patch);
              }}
            />
            <Input value={item.value || ''} placeholder={formatMessage({ id: 'optionValuePlaceholder' })} onChange={e => updateItem(index, { value: e.target.value })} />
            <ColumnLayoutInputs item={item} onPatch={patch => updateItem(index, patch)} formatMessage={formatMessage} />
            <Button
              type="text"
              danger
              className={style['icon-square-btn-sm']}
              icon={<DeleteOutlined />}
              disabled={rows.length <= 1}
              onClick={() => {
                const next = rows.filter((_, i) => i !== index);
                onChange(next.length ? next : [createEmptyMatrixOption()]);
              }}
            />
          </Flex>
        ))}
      </div>
      <Button type="dashed" block icon={<PlusOutlined />} onClick={() => onChange([...rows, createEmptyMatrixOption()])}>
        {formatMessage({ id: 'addOption' })}
      </Button>
    </EditorSection>
  );
};

const MatrixScaleEditor = ({ block, onChange }) => {
  const { formatMessage } = useIntl();
  const layout = resolveMatrixLayout(block);
  const blockRef = useRef(block);
  blockRef.current = block;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const handleRowsChange = useCallback(rows => onChangeRef.current({ ...blockRef.current, rows }), []);
  const handleOptionsChange = useCallback(options => onChangeRef.current({ ...blockRef.current, options }), []);
  const handleColumnsChange = useCallback(columns => onChangeRef.current({ ...blockRef.current, columns }), []);

  return (
    <div className={style['block-body']}>
      <Text type="secondary" className={style['inline-empty']}>
        {formatMessage({ id: `matrixScaleEditorHint_${layout}` })}
      </Text>
      <LabelNameRows
        title={formatMessage({ id: 'matrixScaleRowsTitle' })}
        tip={formatMessage({ id: 'matrixScaleRowsHint' })}
        list={block.rows || []}
        onChange={handleRowsChange}
        createEmpty={createEmptyMatrixRow}
        createKey={createRowKey}
        labelPlaceholder={formatMessage({ id: 'matrixScaleRowLabelPlaceholder' })}
        namePlaceholder={formatMessage({ id: 'matrixScaleRowNamePlaceholder' })}
        addText={formatMessage({ id: 'matrixScaleAddRow' })}
      />
      {layout === 'options' ? (
        <MatrixOptionsEditor value={block.options || []} onChange={handleOptionsChange} />
      ) : (
        <LabelNameRows
          title={formatMessage({ id: 'matrixScaleColumnsTitle' })}
          tip={formatMessage({ id: 'matrixScaleColumnsOptionalHint' })}
          list={block.columns || []}
          onChange={handleColumnsChange}
          createEmpty={createEmptyMatrixColumn}
          createKey={createColKey}
          labelPlaceholder={formatMessage({ id: 'matrixScaleColumnLabelPlaceholder' })}
          namePlaceholder={formatMessage({ id: 'matrixScaleColumnNamePlaceholder' })}
          addText={formatMessage({ id: 'matrixScaleAddColumn' })}
          withColumnLayout
          allowEmpty
        />
      )}
    </div>
  );
};

export default MatrixScaleEditor;
