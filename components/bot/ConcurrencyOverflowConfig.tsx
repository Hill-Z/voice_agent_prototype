// 配置机器人并发满时的挂机话术或转接目标。
import { useEffect, useId, useRef } from 'react';
import type { ChangeEvent, ReactElement } from 'react';
import { PhoneIncoming } from 'lucide-react';
import type { BotVariable, ConcurrencyOverflowPolicy } from '../../types';
import { DEFAULT_HUMAN_QUEUE_ID, HUMAN_QUEUE_OPTIONS, IVR_TARGET_OPTIONS } from '../ivr/transferOptions';
import type { TransferOption } from '../ivr/transferOptions';
import { Select, Switch } from '../ui/FormComponents';
import VariableSpeechEditor from '../ui/VariableSpeechEditor';

type OverflowField = 'speech' | 'queue' | 'ivr' | 'ivrNode';
type EditableOverflowPolicy = ConcurrencyOverflowPolicy & {
  action: 'hangup' | 'transfer';
  transferType: 'queue' | 'ivr';
};

export interface ConcurrencyOverflowError {
  field: OverflowField;
  message: string;
}

interface ConcurrencyOverflowConfigProps {
  value?: ConcurrencyOverflowPolicy;
  variables: BotVariable[];
  onChange: (value: ConcurrencyOverflowPolicy) => void;
  error?: ConcurrencyOverflowError;
}

const DEFAULT_POLICY: EditableOverflowPolicy = {
  enabled: false,
  action: 'hangup',
  transferType: 'queue',
  hangupSpeech: '您好，当前来电较多，请您稍后再拨。感谢您的理解。',
  humanQueueId: DEFAULT_HUMAN_QUEUE_ID,
};

const ACTION_OPTIONS: Array<{ value: EditableOverflowPolicy['action']; label: string }> = [
  { value: 'hangup', label: '挂机' },
  { value: 'transfer', label: '转接' },
];

const TRANSFER_TYPE_OPTIONS: Array<{ value: EditableOverflowPolicy['transferType']; label: string }> = [
  { value: 'queue', label: '队列' },
  { value: 'ivr', label: 'IVR' },
];

const PLACEHOLDER_OPTION: TransferOption = { label: '请选择', value: '' };
const QUEUE_OPTIONS: TransferOption[] = [
  PLACEHOLDER_OPTION,
  ...HUMAN_QUEUE_OPTIONS.map((option: TransferOption): TransferOption =>
    option.value === DEFAULT_HUMAN_QUEUE_ID ? { ...option, label: '默认组' } : option
  ),
];

// 返回选中 IVR 的可跳转节点。
function getIvrNodes(ivrTargetId?: string): TransferOption[] {
  return IVR_TARGET_OPTIONS.find((option) => option.value === ivrTargetId)?.nodes ?? [];
}

// 旧版转 IVR 配置从入口节点进入，已有队列或话术随配置保留。
export function normalizeConcurrencyOverflowPolicy(value?: ConcurrencyOverflowPolicy): EditableOverflowPolicy {
  if (!value) return DEFAULT_POLICY;

  return {
    ...DEFAULT_POLICY,
    ...value,
    action: value.action === 'hangup' ? 'hangup' : 'transfer',
    transferType: value.action === 'transfer_ivr' ? 'ivr' : value.transferType ?? 'queue',
    humanQueueId: value.humanQueueId ?? DEFAULT_HUMAN_QUEUE_ID,
    ivrNodeId: value.ivrNodeId ?? (value.action === 'transfer_ivr' ? getIvrNodes(value.ivrTargetId)[0]?.value : undefined),
  };
}

// 使用机器人接通前可获得的系统和输入变量。
function getSpeechVariables(variables: BotVariable[]): BotVariable[] {
  return variables.filter((variable: BotVariable): boolean =>
    Boolean(variable.name.trim()) && (variable.isSystem || variable.category === 'INPUT')
  );
}

// 保存或发布时只校验已开启的当前动作。
export function getConcurrencyOverflowError(
  value: ConcurrencyOverflowPolicy | undefined,
  variables: BotVariable[],
): ConcurrencyOverflowError | undefined {
  const policy: EditableOverflowPolicy = normalizeConcurrencyOverflowPolicy(value);
  if (!policy.enabled) return;

  if (policy.action === 'hangup') {
    if (!policy.hangupSpeech.trim()) return { field: 'speech', message: '请输入道别话术。' };
    const availableNames: Set<string> = new Set(getSpeechVariables(variables).map((variable) => variable.name.trim()));
    for (const match of policy.hangupSpeech.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)) {
      const name: string = match[1].trim();
      if (!availableNames.has(name)) {
        return { field: 'speech', message: '请将「' + name + '」换为可用于道别话术的变量。' };
      }
    }
    return;
  }

  if (policy.transferType === 'queue') {
    if (!HUMAN_QUEUE_OPTIONS.some((option) => option.value === policy.humanQueueId)) {
      return { field: 'queue', message: '请选择目标队列。' };
    }
    return;
  }

  if (!IVR_TARGET_OPTIONS.some((option) => option.value === policy.ivrTargetId)) {
    return { field: 'ivr', message: '请选择目标 IVR。' };
  }
  if (!getIvrNodes(policy.ivrTargetId).some((node) => node.value === policy.ivrNodeId)) {
    return { field: 'ivrNode', message: '请选择 IVR 节点。' };
  }
}

// 开启时仅显示所选动作需要的配置，切换后保留已填写的内容。
export default function ConcurrencyOverflowConfig({
  value,
  variables,
  onChange,
  error,
}: ConcurrencyOverflowConfigProps): ReactElement {
  const policy: EditableOverflowPolicy = normalizeConcurrencyOverflowPolicy(value);
  const titleId: string = useId();
  const errorId: string = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const speechVariables: BotVariable[] = getSpeechVariables(variables);
  const ivrNodes: TransferOption[] = getIvrNodes(policy.ivrTargetId);
  const errorField: OverflowField | undefined = error?.field;

  // 保存失败时把焦点移到需要补全的字段。
  useEffect((): void => {
    if (errorField) sectionRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errorField]);

  // 局部更新动作设置，保留开关和其他动作中的已填内容。
  const update = (patch: Partial<EditableOverflowPolicy>): void => onChange({ ...policy, ...patch });

  // 只保存处理方式列表中定义的动作。
  const handleActionChange = (event: ChangeEvent<HTMLSelectElement>): void => {
    const action: string = event.currentTarget.value;
    if (action === 'hangup' || action === 'transfer') update({ action });
  };

  // 只写入当前选择的转接类型，切换时可继续使用各自的目标。
  const handleTransferTypeChange = (event: ChangeEvent<HTMLSelectElement>): void => {
    const transferType: string = event.currentTarget.value;
    if (transferType === 'queue' || transferType === 'ivr') update({ transferType });
  };

  // 切换目标 IVR 时清除旧节点，避免把来电转接到其他流程的节点。
  const handleIvrChange = (event: ChangeEvent<HTMLSelectElement>): void => {
    update({ ivrTargetId: event.currentTarget.value, ivrNodeId: undefined });
  };

  // 将提示和焦点关联到实际缺少内容的控件。
  const fieldAttributes = (field: OverflowField): { 'aria-invalid': boolean; 'aria-describedby'?: string } => ({
    'aria-invalid': errorField === field,
    'aria-describedby': errorField === field ? errorId : undefined,
  });

  // 在对应字段正下方显示校验信息。
  const renderError = (field: OverflowField): ReactElement | null => (
    error?.field === field
      ? <p id={errorId} role="alert" className="mb-3 text-xs text-red-600">{error.message}</p>
      : null
  );

  return (
    <section ref={sectionRef} aria-labelledby={titleId} className="mb-8 rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-4 px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-100 bg-sky-50 text-primary">
            <PhoneIncoming size={16} aria-hidden="true" />
          </div>
          <div>
            <h3 id={titleId} className="text-base font-bold tracking-tight text-slate-800">呼入并发限制处理</h3>
            <p className="text-xs text-slate-500">当呼入没有空余并发时，配置处理策略。</p>
          </div>
        </div>
        <Switch
          label=""
          ariaLabel="启用呼入并发限制处理"
          checked={policy.enabled}
          onChange={(enabled: boolean): void => update({ enabled })}
          compact
        />
      </div>
      {policy.enabled && (
        <div className="grid max-w-4xl gap-x-4 px-5 pt-2 md:grid-cols-[9rem_minmax(0,1fr)]">
          <Select
            label="处理方式"
            aria-label="处理方式"
            options={ACTION_OPTIONS}
            value={policy.action}
            onChange={handleActionChange}
          />
          {policy.action === 'hangup' ? (
            <div className="mb-4 [&>p]:mt-1">
              <VariableSpeechEditor
                label="道别话术"
                value={policy.hangupSpeech}
                placeholder="请输入道别话术"
                variables={speechVariables}
                onChange={(hangupSpeech: string): void => update({ hangupSpeech })}
                errorId={errorField === 'speech' ? errorId : undefined}
              />
              {renderError('speech')}
            </div>
          ) : (
            <div className="grid min-w-0 gap-x-4 lg:grid-cols-[9rem_minmax(0,1fr)]">
              <Select
                label="转接类型"
                aria-label="转接类型"
                options={TRANSFER_TYPE_OPTIONS}
                value={policy.transferType}
                onChange={handleTransferTypeChange}
              />
              {policy.transferType === 'queue' ? (
                <div className="min-w-0 [&>p]:-mt-3">
                  <Select
                    label="目标队列"
                    aria-label="目标队列"
                    aria-required
                    {...fieldAttributes('queue')}
                    required
                    options={QUEUE_OPTIONS}
                    value={policy.humanQueueId}
                    onChange={(event: ChangeEvent<HTMLSelectElement>): void => update({ humanQueueId: event.currentTarget.value })}
                  />
                  {renderError('queue')}
                </div>
              ) : (
                <div className="grid min-w-0 grid-cols-2 gap-x-4">
                  <div className="min-w-0 [&>p]:-mt-3">
                    <Select
                      label="目标 IVR"
                      aria-label="目标 IVR"
                      aria-required
                      {...fieldAttributes('ivr')}
                      required
                      options={[PLACEHOLDER_OPTION, ...IVR_TARGET_OPTIONS]}
                      value={policy.ivrTargetId ?? ''}
                      onChange={handleIvrChange}
                    />
                    {renderError('ivr')}
                  </div>
                  <div className="min-w-0 [&>p]:-mt-3">
                    <Select
                      label="IVR 节点"
                      aria-label="IVR 节点"
                      aria-required
                      {...fieldAttributes('ivrNode')}
                      required
                      options={[PLACEHOLDER_OPTION, ...ivrNodes]}
                      value={policy.ivrNodeId ?? ''}
                      onChange={(event: ChangeEvent<HTMLSelectElement>): void => update({ ivrNodeId: event.currentTarget.value })}
                      disabled={ivrNodes.length === 0}
                    />
                    {renderError('ivrNode')}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
