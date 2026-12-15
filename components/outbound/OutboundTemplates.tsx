// 外呼模板列表及页内表单，保存后由外呼任务共用模板。
import React, { useId, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import type { AddOutboundLog } from './outboundWorkspaceData';
import { OUTBOUND_IVR_OPTIONS, OUTBOUND_MODE_LABELS } from './outboundWorkspaceData';
import type { BotConfiguration, CallRestrictionDuration, OutboundTask, OutboundTemplate } from '../../types';
import { Switch } from '../ui/FormComponents';
import RestrictionListPicker from './RestrictionListPicker';
import RestrictionScopeOptions from '../settings/RestrictionScopeOptions';
import RestrictionDurationField from '../settings/RestrictionDurationField';
import { DEFAULT_OUTBOUND_RESTRICTION_LIST_ID, RESTRICTION_SCOPES } from '../settings/callRestrictionsData';
import type { CallRestrictionList } from '../settings/callRestrictionsData';

interface OutboundTemplatesProps {
  bots: BotConfiguration[];
  templates: OutboundTemplate[];
  setTemplates: React.Dispatch<React.SetStateAction<OutboundTemplate[]>>;
  tasks: OutboundTask[];
  addLog: AddOutboundLog;
  restrictionLists: CallRestrictionList[];
}

const NUMBER_OPTIONS = ['02160592249', '02131445977'];
const POOL_ID = 'pool_shanghai';
const FIELD_CLASS = 'h-9 w-full rounded border border-slate-200 bg-white px-3 text-sm text-slate-700 placeholder:text-slate-400 focus:border-primary focus:outline-none disabled:bg-slate-50 disabled:text-slate-400';
const PRIMARY_CLASS = 'inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded bg-primary px-3.5 text-sm font-medium text-white hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
const SECONDARY_CLASS = 'inline-flex h-9 items-center justify-center whitespace-nowrap rounded border border-slate-200 bg-white px-3.5 text-sm text-slate-700 hover:border-primary hover:text-primary';
const LINK_CLASS = 'whitespace-nowrap text-primary hover:underline';
const NORMAL_MODES = ['ai_bot', 'predictive', 'preview'] as const;
const IVR_MODES = ['predictive_ivr', 'ivr_only'] as const;

// 新建时提供可直接演示的拨号默认值，机器人和 IVR 由用户选择。
function createTemplate(): OutboundTemplate {
  return {
    id: '', name: '', remark: '', ivrMode: false, outboundMode: 'ai_bot',
    callerIdType: 'number', callerIdValue: NUMBER_OPTIONS[0], executionTimeId: '1888',
    blacklistId: DEFAULT_OUTBOUND_RESTRICTION_LIST_ID, taskConcurrency: 5, botConcurrency: 5, maxRingDuration: 60,
    retryStrategy: 'retry_priority',
  };
}

interface TemplateFieldProps {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}

// 让标签和输入控件关联，在桌面端保持与参考页面一致的横排布局。
function TemplateField({ label, required, children }: TemplateFieldProps): React.JSX.Element {
  return <label className="grid gap-1.5 sm:grid-cols-[8rem_minmax(0,1fr)] sm:items-start sm:gap-3">
    <span className="text-sm text-slate-700 sm:pt-2">{required && <span aria-hidden="true" className="mr-1 text-red-500">*</span>}{label}</span>
    {children}
  </label>;
}

interface OutboundTemplateEditorProps {
  template: OutboundTemplate;
  bots: BotConfiguration[];
  restrictionLists: CallRestrictionList[];
  onCancel: () => void;
  onSave: (template: OutboundTemplate) => void;
}

// 在同一页面内编辑拨号和呼叫设置，必填项随外呼模式切换。
function OutboundTemplateEditor({ template, bots, restrictionLists, onCancel, onSave }: OutboundTemplateEditorProps): React.JSX.Element {
  const [draft, setDraft] = useState<OutboundTemplate>(template);
  const [showRestrictionErrors, setShowRestrictionErrors] = useState<boolean>(false);
  const restrictionErrorId = useId();
  const scopeErrorId = useId();
  const isBotMode: boolean = !draft.ivrMode && draft.outboundMode === 'ai_bot';
  const savedBotMissing: boolean = Boolean(draft.botConfigId) && !bots.some((bot) => bot.id === draft.botConfigId);
  const savedIvrMissing: boolean = Boolean(draft.ivrFlowId) && !OUTBOUND_IVR_OPTIONS.some((flow) => flow.id === draft.ivrFlowId);
  const availableModes: readonly OutboundTemplate['outboundMode'][] = draft.ivrMode ? IVR_MODES : NORMAL_MODES;
  const outboundLists = restrictionLists.filter((list) => list.direction === 'outbound');
  const selectedListIds = (draft.blacklistIds ?? [draft.blacklistId]).filter((id) => outboundLists.some((list) => list.id === id));
  const refusalOn = isBotMode && (draft.refusalDetection?.enabled ?? false);
  // 历史配置没有单独记录"写入哪些名单"，按模板拨号前拦截的名单兜底，与上一版行为一致。
  const refusalListIds = (draft.refusalDetection?.listIds ?? selectedListIds).filter((id) => outboundLists.some((list) => list.id === id));
  const refusalScopes = draft.refusalDetection?.scopes ?? RESTRICTION_SCOPES.map((scope) => scope.value);
  const refusalDuration: CallRestrictionDuration = draft.refusalDetection?.duration ?? { unit: 'permanent' };
  const missingList = refusalOn && refusalListIds.length === 0;
  const missingScope = refusalOn && refusalScopes.length === 0;

  // 选择机器人时同步该版本的输入变量，供新建任务配置联系单映射。
  const handleBotChange = (id: string): void => {
    const bot = bots.find((item) => item.id === id);
    setDraft({
      ...draft, botConfigId: bot?.id, botName: bot?.name,
      botVersion: bot?.onlineVersion ?? bot?.currentVersion,
      botInputVariables: bot?.variables.filter((variable) => variable.category === 'INPUT'),
    });
  };

  // 保存当前模式的数据，清除与该模式无关的配置。
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (missingList || missingScope) {
      setShowRestrictionErrors(true);
      return;
    }
    onSave({
      ...draft,
      name: draft.name.trim(),
      remark: draft.remark.trim(),
      maxRingDuration: draft.maxRingDuration || 60,
      ivrFlowId: draft.ivrMode ? draft.ivrFlowId : undefined,
      botConfigId: isBotMode ? draft.botConfigId : undefined,
      botName: isBotMode ? draft.botName : undefined,
      botVersion: isBotMode ? draft.botVersion : undefined,
      botInputVariables: isBotMode ? draft.botInputVariables : undefined,
      blacklistIds: selectedListIds,
      blacklistId: selectedListIds[0] ?? '',
      refusalDetection: isBotMode ? { enabled: refusalOn, listIds: refusalListIds, scopes: refusalScopes, duration: refusalDuration } : undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={onCancel} className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-primary"><ArrowLeft size={16} /> 返回模板列表</button>
          <h2 className="border-l border-slate-200 pl-3 text-sm font-semibold text-slate-800">{draft.id ? '编辑外呼模板' : '新建外呼模板'}</h2>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className={SECONDARY_CLASS}>取消</button>
          <button type="submit" className={PRIMARY_CLASS}>保存</button>
        </div>
      </div>
      <div className="space-y-5 px-4 py-5 sm:px-5">
        <section className="space-y-3 border-b border-slate-200 pb-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-800">通用设置</h3>
          <TemplateField label="模板名称" required>
            <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} required pattern=".*\S.*" maxLength={100} placeholder="请输入模板名称" className={FIELD_CLASS} />
          </TemplateField>
          <TemplateField label="备注">
            <textarea value={draft.remark} onChange={(event) => setDraft({ ...draft, remark: event.target.value })} rows={2} placeholder="请输入备注" className="min-h-14 w-full rounded border border-slate-200 px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 focus:border-primary focus:outline-none" />
          </TemplateField>
        </section>
        <section className="space-y-3 border-b border-slate-200 pb-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-800">拨号设置</h3>
          <div className="grid gap-1.5 sm:grid-cols-[8rem_minmax(0,1fr)] sm:items-center sm:gap-3">
            <span className="text-sm text-slate-700">IVR 模式</span>
            <div className="w-fit"><Switch compact label="" ariaLabel="IVR 模式" checked={draft.ivrMode}
              onChange={(checked) => setDraft({ ...draft, ivrMode: checked, outboundMode: checked ? 'predictive_ivr' : 'ai_bot' })} /></div>
          </div>
          <TemplateField label="外呼模式" required>
            <select className={FIELD_CLASS} value={draft.outboundMode} required onChange={(event) => {
              const mode = availableModes.find((key) => key === event.target.value);
              if (mode) setDraft({ ...draft, outboundMode: mode });
            }}>
              {availableModes.map((mode) => <option key={mode} value={mode}>{OUTBOUND_MODE_LABELS[mode]}</option>)}
            </select>
          </TemplateField>
          {draft.ivrMode && <TemplateField label="外呼 IVR" required>
            <select className={FIELD_CLASS} value={draft.ivrFlowId || ''} required onChange={(event) => setDraft({ ...draft, ivrFlowId: event.target.value })}>
              <option value="">请选择外呼 IVR</option>
              {savedIvrMissing && <option value={draft.ivrFlowId}>{draft.ivrFlowId}</option>}
              {OUTBOUND_IVR_OPTIONS.map((flow) => <option key={flow.id} value={flow.id}>{flow.name}</option>)}
            </select>
          </TemplateField>}
          {isBotMode && <TemplateField label="机器人话术" required>
            <select className={FIELD_CLASS} value={draft.botConfigId || ''} required onChange={(event) => handleBotChange(event.target.value)}>
              <option value="">请选择机器人话术</option>
              {savedBotMissing && <option value={draft.botConfigId}>{draft.botName || draft.botConfigId}</option>}
              {bots.map((bot) => <option key={bot.id} value={bot.id}>{bot.name}</option>)}
            </select>
          </TemplateField>}
          <div className="grid gap-1.5 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-3">
            <span className="pt-1 text-sm text-slate-700"><span aria-hidden="true" className="mr-1 text-red-500">*</span>主叫号码</span>
            <div className="space-y-2">
              <div role="group" aria-label="主叫号码类型" className="flex min-h-7 items-center gap-5 text-sm text-slate-700">
                <label className="inline-flex items-center gap-1.5"><input type="radio" name="callerType" checked={draft.callerIdType === 'number'} onChange={() => setDraft({ ...draft, callerIdType: 'number', callerIdValue: NUMBER_OPTIONS[0] })} />号码</label>
                <label className="inline-flex items-center gap-1.5"><input type="radio" name="callerType" checked={draft.callerIdType === 'pool'} onChange={() => setDraft({ ...draft, callerIdType: 'pool', callerIdValue: POOL_ID })} />号码池</label>
              </div>
              <select className={FIELD_CLASS + ' max-w-sm'} aria-label={draft.callerIdType === 'number' ? '主叫号码' : '主叫号码池'} required value={draft.callerIdValue} onChange={(event) => setDraft({ ...draft, callerIdValue: event.target.value })}>
                {draft.callerIdType === 'number' ? Array.from(new Set([...NUMBER_OPTIONS, draft.callerIdValue].filter(Boolean))).map((number) => <option value={number} key={number}>{number}</option>) : <option value={POOL_ID}>上海营销号码池</option>}
              </select>
            </div>
          </div>
          <TemplateField label="任务执行时间" required>
            <select className={FIELD_CLASS} value={draft.executionTimeId} required onChange={(event) => setDraft({ ...draft, executionTimeId: event.target.value })}>
              <option value="">请选择任务执行时间</option>
              <option value="1888">官网呼入体验工作时间设置</option>
            </select>
          </TemplateField>
          <div className="grid gap-1.5 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-3">
            <span className="text-sm text-slate-700 sm:pt-2">限制呼叫名单</span>
            <div className="max-w-lg">
              <RestrictionListPicker lists={outboundLists} value={selectedListIds} onChange={(blacklistIds) => setDraft({ ...draft, blacklistIds })} />
              <p className="mt-1 text-xs text-slate-500">拨号前先比对这批名单，命中即不拨打。</p>
            </div>
          </div>
          <TemplateField label="任务并发数" required>
            <input type="number" min={1} required value={draft.taskConcurrency || ''} onChange={(event) => setDraft({ ...draft, taskConcurrency: Number(event.target.value) })} className={FIELD_CLASS + ' max-w-28'} />
          </TemplateField>
          {isBotMode && <TemplateField label="机器人并发数" required>
            <input type="number" min={1} required value={draft.botConcurrency || ''} onChange={(event) => setDraft({ ...draft, botConcurrency: Number(event.target.value) })} className={FIELD_CLASS + ' max-w-28'} />
          </TemplateField>}
        </section>
        <section className="space-y-3 border-b border-slate-200 pb-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-800">识别禁呼请求</h3>
              <p className="mt-1 text-xs leading-5 text-slate-500">客户明确要求不再来电时，自动将号码加入所选名单。</p>
            </div>
            <div className="w-fit"><Switch compact label="" ariaLabel="识别禁呼请求" checked={refusalOn} disabled={!isBotMode} disabledHint="仅智呼机器人模式可用"
              onChange={(enabled) => { setShowRestrictionErrors(false); setDraft({ ...draft, refusalDetection: { enabled, listIds: refusalListIds, scopes: refusalScopes, duration: refusalDuration } }); }} /></div>
          </div>
          {refusalOn && <>
            <div className="grid gap-1.5 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-3">
              <span className="text-sm text-slate-700 sm:pt-2"><span aria-hidden="true" className="mr-1 text-red-500">*</span>加入名单</span>
              <div className="max-w-lg">
                <RestrictionListPicker lists={outboundLists} value={refusalListIds} filterByScope triggerLabel="加入的限制呼叫名单"
                  onChange={(listIds) => setDraft({ ...draft, refusalDetection: { enabled: true, listIds, scopes: refusalScopes, duration: refusalDuration } })}
                  errorId={showRestrictionErrors && missingList ? restrictionErrorId : undefined} />
                {showRestrictionErrors && missingList && <p id={restrictionErrorId} role="alert" className="mt-1 text-xs text-red-600">请选择至少一个限制呼叫名单</p>}
                <p className="mt-1 text-xs text-slate-500">可多选，下拉顶部可按名单生效范围筛选。</p>
              </div>
            </div>
            <div className="grid gap-1.5 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-3">
              <span className="text-sm text-slate-700 sm:pt-2"><span aria-hidden="true" className="mr-1 text-red-500">*</span>限制范围</span>
              <div>
                <RestrictionScopeOptions value={refusalScopes} onChange={(scopes) => setDraft({ ...draft, refusalDetection: { enabled: true, listIds: refusalListIds, scopes, duration: refusalDuration } })}
                  errorId={showRestrictionErrors && missingScope ? scopeErrorId : undefined} />
                {showRestrictionErrors && missingScope && <p id={scopeErrorId} role="alert" className="mt-1 text-xs text-red-600">请选择至少一种外呼方式</p>}
                <p className="mt-1 text-xs text-slate-500">只按所选方式拦截：只选自动外呼时，人工回访仍可拨打。</p>
              </div>
            </div>
            <div className="grid gap-1.5 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-3">
              <span className="text-sm text-slate-700 sm:pt-2">限制时长</span>
              <div className="max-w-lg">
                <RestrictionDurationField fieldClass={FIELD_CLASS} value={refusalDuration}
                  onChange={(duration) => setDraft({ ...draft, refusalDetection: { enabled: true, listIds: refusalListIds, scopes: refusalScopes, duration } })} />
                {refusalDuration.unit !== 'permanent' && <p className="mt-1 text-xs text-slate-500">从号码加入名单时开始计算。</p>}
              </div>
            </div>
          </>}
        </section>
        <section className="space-y-3">
          <h3 className="mb-3 text-sm font-semibold text-slate-800">呼叫选项</h3>
          <TemplateField label="最大振铃时长（秒）">
            <input type="number" min={1} max={60} value={draft.maxRingDuration || ''} placeholder="最长 60 秒" onChange={(event) => setDraft({ ...draft, maxRingDuration: Number(event.target.value) })} className={FIELD_CLASS + ' max-w-56'} />
          </TemplateField>
          <TemplateField label="呼叫有效性（秒）">
            <input type="number" min={0} value={draft.callValidDuration ?? ''} placeholder="请输入有效通话时长" onChange={(event) => setDraft({ ...draft, callValidDuration: event.target.value === '' ? undefined : Number(event.target.value) })} className={FIELD_CLASS + ' max-w-56'} />
          </TemplateField>
          <div role="group" aria-label="呼叫优先级" className="flex flex-wrap items-center gap-5 text-sm text-slate-700 sm:pl-[8.75rem]">
            <label className="inline-flex items-center gap-1.5"><input type="radio" name="retryStrategy" checked={draft.retryStrategy === 'first_priority'} onChange={() => setDraft({ ...draft, retryStrategy: 'first_priority' })} />首呼优先</label>
            <label className="inline-flex items-center gap-1.5"><input type="radio" name="retryStrategy" checked={draft.retryStrategy === 'retry_priority'} onChange={() => setDraft({ ...draft, retryStrategy: 'retry_priority' })} />重呼优先</label>
          </div>
        </section>
      </div>
    </form>
  );
}

// 模板搜索和编辑沿用当前标签，复制生成独立模板。
export default function OutboundTemplates({ bots, templates, setTemplates, tasks, addLog, restrictionLists }: OutboundTemplatesProps): React.JSX.Element {
  const [editingTemplate, setEditingTemplate] = useState<OutboundTemplate | null>(null);
  const [keyword, setKeyword] = useState<string>('');
  const [query, setQuery] = useState<string>('');
  const filtered = templates.filter((template) => template.name.toLocaleLowerCase().includes(query));

  // 保存后回到模板列表，新建项会出现在任务的模板选择中。
  const handleSave = (template: OutboundTemplate): void => {
    const saved = { ...template, id: template.id || crypto.randomUUID() };
    setTemplates((current) => template.id ? current.map((item) => item.id === saved.id ? saved : item) : [saved, ...current]);
    addLog('外呼模板', saved.name, template.id ? '编辑' : '新建');
    if (!saved.name.toLocaleLowerCase().includes(query)) {
      setKeyword('');
      setQuery('');
    }
    setEditingTemplate(null);
  };

  // 保留被任务引用的模板，删除未引用的模板前再次确认。
  const handleDelete = (template: OutboundTemplate): void => {
    if (tasks.some((task) => task.templateId === template.id)) {
      window.alert('该模板已被外呼任务引用，无法删除。');
      return;
    }
    if (!window.confirm('确认删除该模板吗？')) return;
    setTemplates((current) => current.filter((item) => item.id !== template.id));
    addLog('外呼模板', template.name, '删除');
  };

  // 复制保留原模板的拨号配置，生成不同的名称和编号。
  const handleCopy = (template: OutboundTemplate): void => {
    const copy = { ...template, id: crypto.randomUUID(), name: template.name + '（副本）' };
    setTemplates((current) => [copy, ...current]);
    addLog('外呼模板', copy.name, '复制');
  };

  if (editingTemplate) {
    return <OutboundTemplateEditor template={editingTemplate} bots={bots} restrictionLists={restrictionLists} onSave={handleSave} onCancel={() => setEditingTemplate(null)} />;
  }

  return (
    <div className="p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <form onSubmit={(event) => { event.preventDefault(); setQuery(keyword.trim().toLocaleLowerCase()); }} className="flex flex-wrap items-center gap-2">
          <label htmlFor="outbound-template-search" className="text-sm text-slate-700">模板名称</label>
          <input id="outbound-template-search" type="search" placeholder="请输入模板名称" value={keyword} onChange={(event) => { setKeyword(event.target.value); if (!event.target.value) setQuery(''); }} className={FIELD_CLASS + ' w-48 sm:w-56'} />
          <button type="submit" className={SECONDARY_CLASS}>搜索</button>
        </form>
        <button type="button" onClick={() => setEditingTemplate(createTemplate())} className={PRIMARY_CLASS}><Plus size={15} />新建外呼模板</button>
      </div>
      <div className="overflow-x-auto rounded border border-slate-200">
        <table className="w-full min-w-[630px] text-left text-sm text-slate-700">
          <thead className="bg-slate-50 text-xs text-slate-600"><tr>
            {['ID', '名称', '备注', '外呼模式', '操作'].map((label, index) => <th key={label} scope="col" className={index === 4 ? 'w-40 px-4 py-3 text-center font-medium' : 'px-4 py-3 font-medium'}>{label}</th>)}
          </tr></thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((template) => <tr key={template.id} className="hover:bg-blue-50/50">
              <td className="px-4 py-3 tabular-nums text-slate-500"><span className="block max-w-24 truncate" title={template.id}>{template.id}</span></td>
              <td className="px-4 py-3 font-medium text-slate-800">{template.name}</td>
              <td className="px-4 py-3 text-slate-500">{template.remark || '—'}</td>
              <td className="whitespace-nowrap px-4 py-3">{OUTBOUND_MODE_LABELS[template.outboundMode]}</td>
              <td className="px-4 py-3"><div className="flex justify-center gap-3 text-xs">
                <button type="button" onClick={() => setEditingTemplate(template)} className={LINK_CLASS}>编辑</button>
                <button type="button" onClick={() => handleCopy(template)} className={LINK_CLASS}>复制</button>
                <button type="button" onClick={() => handleDelete(template)} className={LINK_CLASS}>删除</button>
              </div></td>
            </tr>)}
            {!filtered.length && <tr><td colSpan={5} className="p-8 text-center text-slate-500">{query ? '未找到匹配的外呼模板' : '暂无外呼模板'}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
