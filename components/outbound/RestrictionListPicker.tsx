// 外呼模板内的限制呼叫名单多选下拉，支持按名单生效范围筛选。
import React, { useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { OutboundRestrictionScope } from '../../types';
import type { CallRestrictionList } from '../settings/callRestrictionsData';
import { RESTRICTION_SCOPES, restrictionListScopes } from '../settings/callRestrictionsData';

interface RestrictionListPickerProps {
  lists: CallRestrictionList[];
  value: string[];
  onChange: (value: string[]) => void;
  errorId?: string;
  // 打开「按生效范围筛选」时，下拉顶部多一行范围筛选，用于快速找到只拦自动外呼或两者都拦的名单。
  filterByScope?: boolean;
  triggerLabel?: string;
  emptyHint?: string;
}

// 下拉保持打开以便连续勾选，移出焦点或按 Esc 时收起。
export default function RestrictionListPicker({
  lists, value, onChange, errorId, filterByScope = false,
  triggerLabel = '限制呼叫名单', emptyHint = '请先在系统设置中新建呼出名单',
}: RestrictionListPickerProps): React.JSX.Element {
  const [open, setOpen] = useState<boolean>(false);
  const [scopeFilter, setScopeFilter] = useState<OutboundRestrictionScope | ''>('');
  const trigger = useRef<HTMLButtonElement>(null);
  const choicesId = useId();
  const selected = lists.filter((list) => value.includes(list.id));
  // 筛选只影响候选列表，已勾选但被筛掉的名单仍然展示在触发器里，不会因为切筛选而丢选择。
  const visibleLists = lists.filter((list) => !scopeFilter || restrictionListScopes(list).includes(scopeFilter));

  return <div className="relative" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={(event) => {
    if (event.key !== 'Escape' || !open) return;
    event.preventDefault();
    setOpen(false);
    trigger.current?.focus();
  }}>
    <button ref={trigger} type="button" aria-label={triggerLabel} aria-expanded={open} aria-controls={choicesId}
      aria-invalid={Boolean(errorId)} aria-describedby={errorId} onClick={() => setOpen(!open)}
      className="flex min-h-9 w-full items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-left text-sm text-slate-700 hover:border-primary focus-visible:outline focus-visible:outline-1 focus-visible:outline-primary aria-invalid:border-red-500">
      <span className="flex flex-wrap gap-1.5">
        {selected.length ? selected.map((list) => <span className="rounded bg-slate-100 px-2 py-0.5 text-xs" key={list.id}>{list.name}</span>) : <span className="text-slate-400">请选择限制呼叫名单</span>}
      </span>
      <ChevronDown size={15} className="shrink-0 text-slate-400" />
    </button>
    <div id={choicesId} hidden={!open} role="group" aria-label="可选限制呼叫名单" className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded border border-slate-200 bg-white p-1 shadow-md">
      {filterByScope && <div role="group" aria-label="按名单生效范围筛选" className="mb-1 flex flex-wrap items-center gap-1 border-b border-slate-100 px-1 pb-1.5">
        <span className="mr-1 text-xs text-slate-500">生效范围</span>
        {([{ value: '' as const, label: '全部' }, ...RESTRICTION_SCOPES]).map((option) => (
          <button key={option.value || 'all'} type="button" aria-pressed={scopeFilter === option.value}
            onClick={() => setScopeFilter(option.value)}
            className="rounded border border-slate-200 px-2 py-0.5 text-xs text-slate-600 hover:border-primary hover:text-primary aria-pressed:border-primary aria-pressed:bg-sky-50 aria-pressed:text-primary">{option.label}</button>
        ))}
      </div>}
      {visibleLists.map((list) => <label key={list.id} className="flex cursor-pointer items-start gap-2 rounded px-2 py-2 text-sm text-slate-700 hover:bg-blue-50">
        <input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={value.includes(list.id)} onChange={(event) => {
          onChange(event.target.checked ? [...value, list.id] : value.filter((id) => id !== list.id));
        }} />
        <span className="min-w-0">
          <span className="block break-words">{list.name}</span>
          <span className="mt-0.5 block text-xs text-slate-500">{restrictionListScopes(list).map((scope) => RESTRICTION_SCOPES.find((item) => item.value === scope)?.label).join('、')}</span>
        </span>
      </label>)}
      {!visibleLists.length && <p className="px-2 py-2 text-sm text-slate-500">{lists.length ? '没有匹配该生效范围的名单' : emptyHint}</p>}
    </div>
  </div>;
}