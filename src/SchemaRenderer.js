import { createElement } from 'react';
import { Flex } from 'antd';
import { useIntl } from '@kne/react-intl';
import { useIsMobile } from '@kne/responsive-utils';
import { SubmitButton, ResetButton, CancelButton } from '@kne/react-form-antd';
import { ButtonFooter } from '@kne/button-group';
import withLocale from './withLocale';
import renderSchemaContent, { renderSchemaInner } from './renderSchema';
import { hasRenderableContent, normalizeFormActions, normalizeSchema } from './schema';
import { localizeSchema } from './localeText';
import style from './style.module.scss';
import '@kne/form-info/dist/index.css';
import '@kne/info-page/dist/index.css';
import '@kne/button-group/dist/index.css';

const joinClass = (...names) => names.filter(Boolean).join(' ');

/** 解析提交按钮文案与 props（不含显隐）；底部与 Steps 共用文案/样式来源，显隐各自控制 */
const resolveSubmitButtonContent = ({ schema, formatMessage, submitText, submitButtonProps, forceProps } = {}) => {
  const schemaActions = normalizeFormActions(normalizeSchema(schema).actions);
  const resolvedSubmitText =
    (submitText != null && String(submitText).trim() ? submitText : null) || (schemaActions.submitText && String(schemaActions.submitText).trim() ? schemaActions.submitText : null) || formatMessage({ id: 'submit' });
  const resolvedSubmitButtonProps = {
    type: 'primary',
    ...(schemaActions.submitButtonProps || {}),
    ...(submitButtonProps || {}),
    ...(forceProps || {})
  };

  return { submitText: resolvedSubmitText, submitButtonProps: resolvedSubmitButtonProps };
};

/**
 * 底部 actions 的提交按钮显隐：只看 showActions / actions / showSubmit。
 * 不决定 Steps 内提交按钮（Steps 仅由 showLastSubmit 等模块参数控制）。
 */
const resolveFooterSubmitButtonRender = ({ schema, formatMessage, actions, showActions = true, submitText, submitButtonProps, showSubmit }) => {
  if (showActions === false || actions === false || actions === null || actions !== undefined) {
    return null;
  }

  const schemaActions = normalizeFormActions(normalizeSchema(schema).actions);
  const resolvedShowSubmit = showSubmit ?? schemaActions.showSubmit;
  if (!resolvedShowSubmit) {
    return null;
  }

  return resolveSubmitButtonContent({ schema, formatMessage, submitText, submitButtonProps });
};

const createSubmitButton = render => (render ? createElement(SubmitButton, render.submitButtonProps, render.submitText) : null);

const resolveActionNode = ({
  schema,
  formatMessage,
  actions,
  showActions = true,
  submitText,
  resetText,
  cancelText,
  submitButtonProps,
  resetButtonProps,
  cancelButtonProps,
  showSubmit,
  showReset,
  showCancel,
  actionsAlign,
  actionsGap,
  footerClassName,
  buttonFooter = false,
  buttonFooterProps,
  submitButtonRender
}) => {
  if (showActions === false || actions === false || actions === null) {
    return null;
  }

  const normalized = normalizeSchema(schema);
  const schemaActions = normalizeFormActions(normalized.actions);
  const resolvedShowSubmit = showSubmit ?? schemaActions.showSubmit;
  const resolvedShowReset = showReset ?? schemaActions.showReset;
  const resolvedShowCancel = showCancel ?? schemaActions.showCancel;
  const resolvedAlign = actionsAlign || schemaActions.align || 'center';
  const resolvedGap = actionsGap != null ? actionsGap : schemaActions.gap;
  const resolvedResetText = (resetText != null && String(resetText).trim() ? resetText : null) || (schemaActions.resetText && String(schemaActions.resetText).trim() ? schemaActions.resetText : null) || formatMessage({ id: 'reset' });
  const resolvedCancelText =
    (cancelText != null && String(cancelText).trim() ? cancelText : null) || (schemaActions.cancelText && String(schemaActions.cancelText).trim() ? schemaActions.cancelText : null) || formatMessage({ id: 'cancel' });
  const resolvedResetButtonProps = {
    ...(schemaActions.resetButtonProps || {}),
    ...(resetButtonProps || {})
  };
  const resolvedCancelButtonProps = {
    ...(schemaActions.cancelButtonProps || {}),
    ...(cancelButtonProps || {})
  };

  const flexProps = {
    className: style['schema-actions-inner'],
    justify: resolvedAlign,
    gap: resolvedGap ?? 16,
    wrap: 'wrap'
  };

  let actionsEl = null;

  if (actions !== undefined) {
    actionsEl = createElement('div', { className: joinClass(style['schema-actions'], footerClassName) }, createElement(Flex, flexProps, actions));
  } else if (resolvedShowSubmit || resolvedShowReset || resolvedShowCancel) {
    const submitNode = submitButtonRender ? createSubmitButton(submitButtonRender) : resolvedShowSubmit ? createSubmitButton(resolveFooterSubmitButtonRender({ schema, formatMessage, submitText, submitButtonProps, showSubmit })) : null;
    actionsEl = createElement(
      'div',
      { className: joinClass(style['schema-actions'], footerClassName) },
      createElement(
        Flex,
        flexProps,
        submitNode,
        resolvedShowReset ? createElement(ResetButton, resolvedResetButtonProps, resolvedResetText) : null,
        resolvedShowCancel ? createElement(CancelButton, resolvedCancelButtonProps, resolvedCancelText) : null
      )
    );
  }

  if (!actionsEl) {
    return null;
  }

  if (!buttonFooter) {
    return actionsEl;
  }

  const footerProps = buttonFooterProps || {};
  return createElement(ButtonFooter, footerProps, actionsEl);
};

export const SchemaRendererInner = withLocale(props => {
  const {
    schema,
    preview = false,
    className,
    children,
    showActions = true,
    actions,
    submitText,
    resetText,
    cancelText,
    submitButtonProps,
    resetButtonProps,
    cancelButtonProps,
    showSubmit,
    showReset,
    showCancel,
    actionsAlign,
    actionsGap,
    bodyClassName,
    footerClassName,
    buttonFooter = false,
    buttonFooterProps,
    languages
  } = props;
  const { formatMessage, locale } = useIntl();
  const isMobile = useIsMobile();
  const normalized = normalizeSchema(localizeSchema(schema, locale, languages));

  if (!hasRenderableContent(normalized)) {
    return null;
  }

  const actionParams = {
    schema: normalized,
    formatMessage,
    showActions,
    actions,
    submitText,
    resetText,
    cancelText,
    submitButtonProps,
    resetButtonProps,
    cancelButtonProps,
    showSubmit,
    showReset,
    showCancel,
    actionsAlign,
    actionsGap,
    footerClassName,
    buttonFooter,
    buttonFooterProps
  };
  // 底部显隐与 Steps 内提交解耦：Steps 仅由模块 showLastSubmit 控制，且强制圆角
  const footerSubmitButtonRender = resolveFooterSubmitButtonRender(actionParams);
  const stepsSubmitButton = createSubmitButton(resolveSubmitButtonContent({ ...actionParams, forceProps: { shape: 'round' } }));
  const actionNode = resolveActionNode({ ...actionParams, submitButtonRender: footerSubmitButtonRender });

  return renderSchemaInner(normalized, {
    preview,
    className,
    bodyClassName,
    isMobile,
    formatMessage,
    locale,
    children,
    actionNode,
    submitButton: stepsSubmitButton
  });
});

const SchemaRenderer = withLocale(props => {
  const {
    schema,
    formProps = {},
    preview = false,
    className,
    children,
    showActions = true,
    actions,
    submitText,
    resetText,
    cancelText,
    submitButtonProps,
    resetButtonProps,
    cancelButtonProps,
    showSubmit,
    showReset,
    showCancel,
    actionsAlign,
    actionsGap,
    bodyClassName,
    footerClassName,
    buttonFooter = false,
    buttonFooterProps,
    languages
  } = props;
  const { formatMessage, locale } = useIntl();
  const isMobile = useIsMobile();
  const normalized = normalizeSchema(localizeSchema(schema, locale, languages));

  if (!hasRenderableContent(normalized)) {
    return null;
  }

  const actionParams = {
    schema: normalized,
    formatMessage,
    showActions,
    actions,
    submitText,
    resetText,
    cancelText,
    submitButtonProps,
    resetButtonProps,
    cancelButtonProps,
    showSubmit,
    showReset,
    showCancel,
    actionsAlign,
    actionsGap,
    footerClassName,
    buttonFooter,
    buttonFooterProps
  };
  // 底部显隐与 Steps 内提交解耦：Steps 仅由模块 showLastSubmit 控制，且强制圆角
  const footerSubmitButtonRender = resolveFooterSubmitButtonRender(actionParams);
  const stepsSubmitButton = createSubmitButton(resolveSubmitButtonContent({ ...actionParams, forceProps: { shape: 'round' } }));
  const actionNode = resolveActionNode({ ...actionParams, submitButtonRender: footerSubmitButtonRender });

  return renderSchemaContent(normalized, {
    preview,
    formProps,
    className,
    bodyClassName,
    isMobile,
    formatMessage,
    locale,
    children,
    actionNode,
    submitButton: stepsSubmitButton
  });
});

export default SchemaRenderer;
