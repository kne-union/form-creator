import { createElement, useEffect, useMemo } from 'react';
import { useFormContext } from '@kne/react-form-antd';
import { evaluateVisibleWhen, getByPath, isEmptyValue } from './fieldCondition';

/**
 * 按 visibleWhen 控制整个模块显隐：
 * 不满足条件时卸载 children（不参与校验），并清空模块内已填写的字段值（与 ConditionalFormInfo 字段行为一致）
 */
const ConditionalBlock = ({ visibleWhen, knownNames, clearNames = [], children }) => {
  const { formData, openApi } = useFormContext() || {};
  const hasForm = !!openApi;
  const visible = !hasForm || evaluateVisibleWhen(visibleWhen, formData, knownNames);
  const names = useMemo(() => (Array.isArray(clearNames) ? clearNames.filter(Boolean) : []), [clearNames]);

  useEffect(() => {
    if (!hasForm || visible || !names.length) {
      return;
    }
    const toClear = names.filter(name => !isEmptyValue(getByPath(formData, name)));
    if (toClear.length) {
      openApi.setFields(
        toClear.map(name => ({ name, value: undefined })),
        { runValidate: false }
      );
    }
  }, [visible, names, formData, openApi, hasForm]);

  if (!visible) {
    return null;
  }

  return children;
};

export default ConditionalBlock;
