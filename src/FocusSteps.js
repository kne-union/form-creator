import { cloneElement, isValidElement, useEffect, useRef, useState } from 'react';
import { Button } from 'antd';
import { ArrowLeftOutlined, ArrowRightOutlined } from '@ant-design/icons';
import FormInfo, { Steps, validateFieldsByName } from '@kne/form-info';
import { useFormContext } from '@kne/react-form-antd';
import style from './style.module.scss';

const cx = (...names) => names.filter(Boolean).join(' ');

const renderFocusSubmitButton = submitButton => {
  if (!isValidElement(submitButton)) {
    return submitButton || null;
  }
  return cloneElement(submitButton, {
    shape: 'round',
    className: cx(style['steps-focus-next-btn'], submitButton.props?.className)
  });
};

const getStepFieldNames = item => (Array.isArray(item?.fieldNames) && item.fieldNames.length ? item.fieldNames : (item?.list || []).map(field => field?.props?.name)).filter(Boolean);

const FocusStepsHeader = ({ items, current, stepTitle, formatMessage, onJump }) => {
  const total = items.length;
  const isLast = current >= total - 1;

  return (
    <div className={style['steps-focus-header']}>
      <div className={style['steps-focus-meta']}>
        <span className={style['steps-focus-count']}>
          <span className={style['steps-focus-count-current']}>{String(current + 1).padStart(2, '0')}</span>
          <span className={style['steps-focus-count-total']}>/ {String(total).padStart(2, '0')}</span>
        </span>
        <span className={style['steps-focus-next']} title={isLast ? undefined : stepTitle(current + 1)}>
          {isLast ? formatMessage({ id: 'stepsFocusLast' }) : formatMessage({ id: 'stepsFocusNext' }, { title: stepTitle(current + 1) })}
        </span>
      </div>
      <div className={style['steps-focus-title']}>{stepTitle(current)}</div>
      <div className={style['steps-focus-track']} role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={current + 1}>
        {items.map((item, index) => (
          <button
            key={item.key || index}
            type="button"
            className={cx(style['steps-focus-segment'], index < current && style['is-done'], index === current && style['is-current'])}
            title={stepTitle(index)}
            aria-label={stepTitle(index)}
            disabled={index >= current}
            onClick={() => onJump(index)}
          />
        ))}
      </div>
    </div>
  );
};

const FocusStepsActions = ({ items, current, formatMessage, onChange, submitButton }) => {
  const { openApi } = useFormContext() || {};
  const [loading, setLoading] = useState(false);
  const isFirst = current <= 0;
  const isLast = current >= items.length - 1;

  const handleNext = async () => {
    if (loading || isLast) {
      return;
    }
    setLoading(true);
    try {
      const names = getStepFieldNames(items[current]);
      // validateFieldsByName 失败时会滚到首个错字段（同提交 ScrollToError）；旧版 form-info 无此行为时下方兜底
      if (await validateFieldsByName(openApi, names)) {
        onChange(current + 1);
        return;
      }
      const firstInvalid = names.find(name => {
        const field = openApi?.getField?.({ name });
        return field && field.isPass === false;
      });
      const el = firstInvalid ? openApi?.getField?.({ name: firstInvalid })?.fieldRef?.current : null;
      if (el && typeof el.scrollIntoView === 'function') {
        requestAnimationFrame(() => {
          el.scrollIntoView();
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={style['steps-focus-actions']}>
      <div className={style['steps-focus-actions-side']}>
        {!isFirst ? (
          <Button className={style['steps-focus-prev']} variant="text" color="default" icon={<ArrowLeftOutlined />} onClick={() => onChange(current - 1)}>
            {formatMessage({ id: 'stepsFocusPrev' })}
          </Button>
        ) : null}
      </div>
      <div className={cx(style['steps-focus-actions-side'], style['is-end'])}>
        {isLast ? (
          renderFocusSubmitButton(submitButton)
        ) : (
          <Button className={style['steps-focus-next-btn']} variant="filled" color="primary" loading={loading} onClick={handleNext}>
            {formatMessage({ id: 'stepsFocusNextBtn' })}
            <ArrowRightOutlined className={style['steps-focus-next-btn-icon']} />
          </Button>
        )}
      </div>
    </div>
  );
};

/**
 * stepsStyle: 'focus'：受控 current，用自绘头部（序号 / 标题 / 分段进度）替换 antd 步骤条，
 * 并用自绘底部操作区替换 form-info 的链接式上一步 / 下一步；提交失败跳错步、重置仍由 form-info Steps 负责。
 * 最后一步右侧提交按钮取自表单 SubmitButton 的 render 参数（submitButton），不单独定义。
 */
const FocusSteps = ({ items = [], formatMessage, stepsClassName, submitButton, ...props }) => {
  const { openApi } = useFormContext() || {};
  const [current, setCurrent] = useState(0);
  const headerRef = useRef(null);
  const mountedRef = useRef(false);
  const safeCurrent = Math.min(current, Math.max(items.length - 1, 0));
  const currentRef = useRef(safeCurrent);
  currentRef.current = safeCurrent;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const stepTitle = index => items[index]?.title || formatMessage({ id: 'untitledStep' }, { index: index + 1 });

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const node = headerRef.current;
    if (node && node.getBoundingClientRect().top < 0) {
      node.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [safeCurrent]);

  // 提交失败时：若当前步字段有错则强制留在当前步，避免误跳到后续错步
  useEffect(() => {
    const emitter = openApi?.emitter;
    if (!emitter?.addListener) {
      return undefined;
    }
    const stayIfCurrentHasError = errors => {
      const step = itemsRef.current[currentRef.current];
      const names = new Set(getStepFieldNames(step));
      if (!names.size) {
        return;
      }
      const currentHasError = (errors || []).some(item => names.has(item?.name) || names.has(item?.groupName));
      if (currentHasError) {
        setCurrent(currentRef.current);
      }
    };
    const errorSub = emitter.addListener('form:submit:error', stayIfCurrentHasError);
    const completeSub = emitter.addListener('form:submit:complete', ({ isPass, errors } = {}) => {
      if (!isPass) {
        stayIfCurrentHasError(errors);
      }
    });
    return () => {
      errorSub?.remove?.();
      completeSub?.remove?.();
    };
  }, [openApi]);

  const focusItems = items.map((item, index) => {
    if (index !== safeCurrent) {
      return item;
    }
    return {
      ...item,
      title: (
        <div ref={headerRef}>
          <FocusStepsHeader items={items} current={safeCurrent} stepTitle={stepTitle} formatMessage={formatMessage} onJump={setCurrent} />
        </div>
      ),
      children: (
        <>
          {item.children != null ? item.children : <FormInfo column={item.column} gap={item.gap} list={item.list || []} className={item.className} />}
          <FocusStepsActions items={items} current={safeCurrent} formatMessage={formatMessage} onChange={setCurrent} submitButton={submitButton} />
        </>
      )
    };
  });

  // showActions=false：上一步/下一步/最后一步提交均由 FocusStepsActions 绘制
  return <Steps {...props} showActions={false} orientation="horizontal" stepsClassName={cx(stepsClassName, style['steps-focus'])} items={focusItems} current={safeCurrent} onChange={setCurrent} />;
};

export default FocusSteps;
