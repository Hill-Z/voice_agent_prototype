// 限制呼叫名单的新建名单及号码编辑表单。
import React, { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { CallRestrictionDuration, OutboundRestrictionScope } from '../../types';
import RestrictionDurationField from './RestrictionDurationField';
import type { CallRestrictionList, RestrictedNumber, RestrictionDirection } from './callRestrictionsData';
import { normalizeRestrictionPhone, RESTRICTION_SCOPES, RESTRICTION_SOURCES, restrictionExpiry, restrictionListScopes } from './callRestrictionsData';
import RestrictionScopeOptions from './RestrictionScopeOptions';

export const RESTRICTION_FIELD = 'h-9 w-full rounded border border-slate-200 bg-white px-2.5 text-sm text-slate-700 placeholder:text-slate-400 focus:border-primary focus:outline-none disabled:bg-slate-100';
export const RESTRICTION_PRIMARY = 'inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded bg-primary px-3 text-sm font-medium text-white hover:brightness-95';
export const RESTRICTION_SECONDARY = 'inline-flex h-9 items-center justify-center whitespace-nowrap rounded border border-slate-200 bg-white px-3 text-sm text-slate-700 hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40';

interface RestrictionDialogProps {
  title: string;
  onClose: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  children: React.ReactNode;
}

// 使用原生弹窗保留焦点限制，并支持 Esc 关闭。
function RestrictionDialog({ title, onClose, onSubmit, children }: RestrictionDialogProps): React.JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return <dialog ref={dialog} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose(); }}
    className="mx-auto mb-auto mt-[min(11vh,6.25rem)] max-h-[calc(89vh-1rem)] w-[calc(100%-2rem)] max-w-[640px] rounded-sm border border-slate-200 bg-white p-0 text-slate-800 shadow-xl backdrop:bg-black/40">
    <form onSubmit={onSubmit}>
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
        <h2 id={titleId} className="font-semibold">{title}</h2>
        <button type="button" aria-label="关闭" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={18} /></button>
      </div>
      <div className="space-y-4 px-5 py-5">{children}</div>
      <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
        <button type="button" onClick={onClose} className={RESTRICTION_SECONDARY}>取消</button>
        <button type="submit" className={RESTRICTION_PRIMARY}>保存</button>
      </div>
    </form>
  </dialog>;
}

interface RestrictionFieldProps {
  name: string;
  required?: boolean;
  children: React.ReactNode;
}

// 按参考页面布局左侧字段名、右侧控件。
function RestrictionField({ name, required, children }: RestrictionFieldProps): React.JSX.Element {
  return <label className="grid gap-1.5 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-3">
    <span className="text-sm text-slate-700 sm:pt-2">{required && <span aria-hidden="true" className="mr-1 text-red-500">*</span>}{name}</span>
    {children}
  </label>;
}

interface RestrictionListDialogProps {
  existingLists: CallRestrictionList[];
  direction: RestrictionDirection;
  onClose: () => void;
  onSave: (name: string, description: string, scopes: OutboundRestrictionScope[]) => void;
}

// 名单名称在同一呼叫方向内保持唯一；呼出名单额外维护生效范围，供禁呼识别按类型筛选。
export function RestrictionListDialog({ existingLists, direction, onClose, onSave }: RestrictionListDialogProps): React.JSX.Element {
  const [name, setName] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [scopes, setScopes] = useState<OutboundRestrictionScope[]>(RESTRICTION_SCOPES.map((scope) => scope.value));
  const [error, setError] = useState<string>('');
  const errorId = useId();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (existingLists.some((list) => list.name.toLocaleLowerCase() === name.trim().toLocaleLowerCase())) {
      setError('此名单名称已存在');
      return;
    }
    onSave(name.trim(), description.trim(), direction === 'outbound' ? scopes : []);
  };

  return <RestrictionDialog title="新建黑名单" onClose={onClose} onSubmit={handleSubmit}>
    <RestrictionField name="名单名称" required>
      <span>
        <input value={name} onChange={(event) => { setName(event.target.value); setError(''); }} maxLength={40} pattern=".*\S.*" required placeholder="请输入名单名称" aria-describedby={error ? errorId : undefined} aria-invalid={Boolean(error)} className={RESTRICTION_FIELD} />
        {error && <span id={errorId} role="alert" className="mt-1 block text-xs text-red-600">{error}</span>}
      </span>
    </RestrictionField>
    <RestrictionField name="描述">
      <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={150} rows={2} placeholder="请输入描述" className="w-full rounded border border-slate-200 px-2.5 py-2 text-sm focus:border-primary focus:outline-none" />
    </RestrictionField>
    {direction === 'outbound' && <div className="grid gap-1.5 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-3">
      <span className="text-sm text-slate-700 sm:pt-2">生效范围</span>
      <div>
        <RestrictionScopeOptions value={scopes} onChange={setScopes} />
        <p className="mt-1 text-xs text-slate-500">名单里新增的号码默认按这里勾选的范围生效。</p>
      </div>
    </div>}
  </RestrictionDialog>;
}

interface RestrictedNumberDialogProps {
  list: CallRestrictionList;
  editing?: RestrictedNumber;
  batch: boolean;
  onClose: () => void;
  onSave: (rows: RestrictedNumber[]) => void;
}

// 校验名单内的重复号码、限制范围和解除时间，编辑时保留来源。
export function RestrictedNumberDialog({ list, editing, batch, onClose, onSave }: RestrictedNumberDialogProps): React.JSX.Element {
  const [phones, setPhones] = useState<string>(editing?.phone ?? '');
  const [temporary, setTemporary] = useState<boolean>(Boolean(editing?.expiresAt));
  const [duration, setDuration] = useState<CallRestrictionDuration>({ unit: 'permanent' });
  const [expiresAt, setExpiresAt] = useState<string>(editing?.expiresAt ?? '');
  const [scopes, setScopes] = useState<OutboundRestrictionScope[]>(editing?.scopes
    ?? (restrictionListScopes(list).length ? restrictionListScopes(list) : RESTRICTION_SCOPES.map((scope) => scope.value)));
  const [reason, setReason] = useState<string>(editing?.reason ?? '');
  const [errors, setErrors] = useState<{ phone?: string; scopes?: string; expiresAt?: string }>({});
  const phoneErrorId = useId();
  const scopeErrorId = useId();
  const expiryErrorId = useId();

  // 批量添加一次校验全部号码，出现重复或格式错误时提示当前字段。
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const values = (batch ? phones.split(/[\r\n,，;；]+/) : [phones]).map(normalizeRestrictionPhone).filter(Boolean);
    const nextErrors: typeof errors = {};
    if (!values.length || values.some((phone) => !/^\+?[0-9]{7,15}$/.test(phone))) {
      nextErrors.phone = '请输入有效的电话号码。';
    } else if (new Set(values).size !== values.length || values.some((phone) => list.numbers.some((row) => row.phone === phone && row.id !== editing?.id))) {
      nextErrors.phone = '该名单中已有相同号码，或本次输入包含重复号码。';
    }
    if (list.direction === 'outbound' && !scopes.length) nextErrors.scopes = '请选择至少一种外呼方式。';
    const now = new Date();
    const end = restrictionExpiry(now, duration);
    if (editing && temporary && (!expiresAt || (expiresAt !== editing.expiresAt && new Date(expiresAt) <= now))) {
      nextErrors.expiresAt = '解除限制时间必须晚于当前时间。';
    }
    if (end && (!Number.isFinite(end.getTime()) || end.getFullYear() > 9999)) nextErrors.expiresAt = '限制时长超出可用日期范围。';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    const addedAt = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 19);
    const releaseTime = editing ? (temporary ? expiresAt : '') : end
      ? new Date(end.getTime() - end.getTimezoneOffset() * 60_000).toISOString().slice(0, 19) : '';
    onSave(values.map((phone) => ({
      id: editing?.id ?? crypto.randomUUID(), phone, addedAt: editing?.addedAt ?? addedAt,
      expiresAt: releaseTime, scopes: list.direction === 'outbound' ? scopes : [],
      source: editing?.source ?? 'manual', sourceTask: editing?.sourceTask, sourceCallId: editing?.sourceCallId, reason: reason.trim(),
    })));
  };

  return <RestrictionDialog title={editing ? '编辑号码' : batch ? '批量添加号码' : '添加号码'} onClose={onClose} onSubmit={handleSubmit}>
    <RestrictionField name={batch ? '电话号码列表' : '电话号码'} required>
      <span>
        {batch ? <textarea value={phones} onChange={(event) => setPhones(event.target.value)} required rows={4} placeholder="每行一个号码，也可用逗号分隔" aria-describedby={errors.phone ? phoneErrorId : undefined} aria-invalid={Boolean(errors.phone)} className="w-full rounded border border-slate-200 px-2.5 py-2 text-sm focus:border-primary focus:outline-none" />
          : <input type="tel" value={phones} onChange={(event) => setPhones(event.target.value)} readOnly={Boolean(editing)} required maxLength={32} placeholder="请输入电话号码" aria-describedby={errors.phone ? phoneErrorId : undefined} aria-invalid={Boolean(errors.phone)} className={RESTRICTION_FIELD + ' read-only:bg-slate-100'} />}
        {errors.phone && <span id={phoneErrorId} role="alert" className="mt-1 block text-xs text-red-600">{errors.phone}</span>}
      </span>
    </RestrictionField>
    {!editing && <div className="grid gap-1.5 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-3">
      <span className="text-sm text-slate-700 sm:pt-2">限制时长</span>
      <div>
        <RestrictionDurationField fieldClass={RESTRICTION_FIELD} value={duration} onChange={setDuration} />
        {errors.expiresAt && <p role="alert" className="mt-1 text-xs text-red-600">{errors.expiresAt}</p>}
      </div>
    </div>}
    {editing && <RestrictionField name="限制时长">
      <select className={RESTRICTION_FIELD} value={temporary ? 'temporary' : 'permanent'} onChange={(event) => setTemporary(event.target.value === 'temporary')}>
        <option value="permanent">永久限制</option><option value="temporary">指定解除时间</option>
      </select>
    </RestrictionField>}
    {editing && temporary && <RestrictionField name="解除限制时间" required>
      <span>
        <input type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} required aria-describedby={errors.expiresAt ? expiryErrorId : undefined} aria-invalid={Boolean(errors.expiresAt)} className={RESTRICTION_FIELD} />
        {errors.expiresAt && <span id={expiryErrorId} role="alert" className="mt-1 block text-xs text-red-600">{errors.expiresAt}</span>}
      </span>
    </RestrictionField>}
    {list.direction === 'outbound' && <div className="grid gap-1.5 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-3">
      <span className="text-sm text-slate-700 sm:pt-2"><span aria-hidden="true" className="mr-1 text-red-500">*</span>限制范围</span>
      <div>
        <RestrictionScopeOptions value={scopes} onChange={setScopes} errorId={errors.scopes ? scopeErrorId : undefined} />
        {errors.scopes && <p id={scopeErrorId} role="alert" className="text-xs text-red-600">{errors.scopes}</p>}
      </div>
    </div>}
    {editing && <div className="grid gap-1.5 text-sm text-slate-700 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-3">
      <span>限制来源</span>
      <div className="min-w-0 space-y-1">
        <p>{RESTRICTION_SOURCES[editing.source]}</p>
      </div>
    </div>}
    <RestrictionField name="限制原因">
      <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={150} placeholder="请输入限制原因，最多 150 字" className="w-full rounded border border-slate-200 px-2.5 py-2 text-sm focus:border-primary focus:outline-none" />
    </RestrictionField>
    {editing?.sourceTask && <p className="text-xs text-slate-500 sm:pl-[7.25rem]">外呼任务：{editing.sourceTask.name}（{editing.sourceTask.id}）</p>}
    {editing?.sourceCallId && <p className="break-all font-mono text-xs text-slate-500 sm:pl-[7.25rem]">Call ID：{editing.sourceCallId}</p>}
  </RestrictionDialog>;
}
