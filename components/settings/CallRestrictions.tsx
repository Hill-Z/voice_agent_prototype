// 系统设置中的限制呼入、限制呼出名单与号码管理。
import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { OutboundRestrictionScope } from '../../types';
import type { CallRestrictionList, RestrictedNumber, RestrictionDirection, RestrictionSource } from './callRestrictionsData';
import { displayRestrictionTime, normalizeRestrictionPhone, RESTRICTION_SCOPES, RESTRICTION_SOURCES } from './callRestrictionsData';
import { RestrictedNumberDialog, RestrictionListDialog, RESTRICTION_FIELD, RESTRICTION_PRIMARY, RESTRICTION_SECONDARY } from './CallRestrictionDialogs';

const DIRECTION_TABS: { value: RestrictionDirection; label: string }[] = [
  { value: 'inbound', label: '限制呼入' }, { value: 'outbound', label: '限制呼出' },
];
const LIST_PAGE_SIZES = [10, 20, 50];
const NUMBER_PAGE_SIZES = [20, 50, 100];
const LINK_STYLE = 'text-primary hover:underline';
type NumberDialogState = { kind: 'add' | 'batch' } | { kind: 'edit'; record: RestrictedNumber };

interface RestrictionFilters {
  source: RestrictionSource | '';
  phone: string;
}

const EMPTY_FILTERS: RestrictionFilters = { source: '', phone: '' };

interface RestrictionPaginationProps {
  label: string;
  count: number;
  current: number;
  size: number;
  sizes: number[];
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
}

// 名单列表、号码列表各自翻页，页数根据当前筛选即时计算。
function RestrictionPagination({ label, count, current, size, sizes, onPageChange, onSizeChange }: RestrictionPaginationProps): React.JSX.Element {
  const pages = Math.max(1, Math.ceil(count / size));
  const pageButton = 'grid size-8 place-items-center rounded border border-slate-200 text-slate-500 hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40';
  return <nav aria-label={label} className={label === '名单分页' ? 'flex flex-wrap items-center justify-center gap-1.5 px-3 py-3 text-xs text-slate-500' : 'flex flex-wrap items-center justify-end gap-1.5 px-3 py-3 text-xs text-slate-500'}>
    <button type="button" aria-label="上一页" disabled={current <= 1} onClick={() => onPageChange(current - 1)} className={pageButton}><ChevronLeft size={15} /></button>
    <span aria-current="page" aria-label={`第 ${current} 页，共 ${pages} 页`} className="grid h-8 min-w-8 place-items-center rounded border border-blue-200 bg-blue-50 px-1 text-primary">{current}</span>
    <button type="button" aria-label="下一页" disabled={current >= pages} onClick={() => onPageChange(current + 1)} className={pageButton}><ChevronRight size={15} /></button>
    <select aria-label="每页条数" value={size} onChange={(event) => onSizeChange(Number(event.target.value))} className="h-8 rounded border border-slate-200 bg-white px-1.5 text-xs text-slate-700">
      {sizes.map((item) => <option key={item} value={item}>{item} 条/页</option>)}
    </select>
  </nav>;
}

interface CallRestrictionsProps {
  lists: CallRestrictionList[];
  setLists: React.Dispatch<React.SetStateAction<CallRestrictionList[]>>;
  // 禁呼识别产生的记录要能顺着 Call ID 回到那一通电话，因此由上层注入跳转。
  onOpenCallRecord?: (callId: string) => void;
}

// 两个方向独立展示名单，号码操作只作用于当前选中的名单。
export default function CallRestrictions({ lists, setLists, onOpenCallRecord }: CallRestrictionsProps): React.JSX.Element {
  const [direction, setDirection] = useState<RestrictionDirection>('outbound');
  const [listId, setListId] = useState<string>('');
  const [listPage, setListPage] = useState<number>(1);
  const [listSize, setListSize] = useState<number>(LIST_PAGE_SIZES[0]);
  const [numberPage, setNumberPage] = useState<number>(1);
  const [numberSize, setNumberSize] = useState<number>(NUMBER_PAGE_SIZES[0]);
  const [filterDraft, setFilterDraft] = useState<RestrictionFilters>(EMPTY_FILTERS);
  const [filters, setFilters] = useState<RestrictionFilters>(EMPTY_FILTERS);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [newList, setNewList] = useState<boolean>(false);
  const [numberDialog, setNumberDialog] = useState<NumberDialogState | null>(null);
  const [notice, setNotice] = useState<string>('');

  const directionalLists = lists.filter((list) => list.direction === direction);
  const activeList = directionalLists.find((list) => list.id === listId) ?? directionalLists[0];
  const listPageCount = Math.min(listPage, Math.max(1, Math.ceil(directionalLists.length / listSize)));
  const visibleLists = directionalLists.slice((listPageCount - 1) * listSize, listPageCount * listSize);
  const filteredNumbers = (activeList?.numbers ?? []).filter((record) => (!filters.source || record.source === filters.source)
    && record.phone.includes(filters.phone));
  const numberPageCount = Math.min(numberPage, Math.max(1, Math.ceil(filteredNumbers.length / numberSize)));
  const visibleNumbers = filteredNumbers.slice((numberPageCount - 1) * numberSize, numberPageCount * numberSize);
  const visibleIds = visibleNumbers.map((record) => record.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
  const someVisibleSelected = visibleIds.some((id) => selectedIds.includes(id));

  // 换名单时清空上一个名单的筛选和勾选。
  const selectList = (id: string): void => {
    setListId(id);
    setFilterDraft(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
    setNumberPage(1);
    setSelectedIds([]);
    setNotice('');
  };

  // 换方向后回到该方向的首个名单。
  const selectDirection = (next: RestrictionDirection): void => {
    if (next === direction) return;
    setDirection(next);
    setListPage(1);
    selectList('');
  };

  // 新名单保存后出现在当前方向，也会加入模板的呼出名单下拉。
  const createList = (name: string, description: string, scopes: OutboundRestrictionScope[]): void => {
    const list: CallRestrictionList = { id: crypto.randomUUID(), direction, name, description, scopes, numbers: [] };
    setLists((previous) => [list, ...previous]);
    setListPage(1);
    selectList(list.id);
    setNewList(false);
    setNotice('名单已创建');
  };

  // 保存后留在当前名单，新增号码显示在第一行。
  const saveNumbers = (rows: RestrictedNumber[]): void => {
    if (!activeList || !numberDialog) return;
    const targetId = activeList.id;
    const editId = numberDialog.kind === 'edit' ? numberDialog.record.id : undefined;
    setLists((previous) => previous.map((list) => list.id === targetId ? {
      ...list, numbers: editId ? list.numbers.map((record) => record.id === editId ? rows[0] : record) : [...rows, ...list.numbers],
    } : list));
    if (!editId) selectList(targetId);
    setNumberDialog(null);
    setNotice(editId ? '号码已保存' : `已添加 ${rows.length} 个号码`);
  };

  // 删除会解除当前名单对号码的限制，单条和批量均要求确认。
  const removeNumbers = (ids: string[]): void => {
    if (!activeList || !ids.length || !window.confirm(`确认从「${activeList.name}」删除 ${ids.length} 个号码？`)) return;
    setLists((previous) => previous.map((list) => list.id === activeList.id ? { ...list, numbers: list.numbers.filter((record) => !ids.includes(record.id)) } : list));
    setSelectedIds((previous) => previous.filter((id) => !ids.includes(id)));
    setNotice(`已删除 ${ids.length} 个号码`);
  };

  // 翻页时清空选择，批量操作只处理眼前选中的号码。
  const changeNumberPage = (page: number): void => { setNumberPage(page); setSelectedIds([]); };

  return <div className="min-h-full p-3">
    <div className="min-h-[calc(100vh-7rem)] bg-white">
      <div role="tablist" aria-label="限制呼叫方向" className="flex gap-2.5 px-4">
        {DIRECTION_TABS.map((tab) => <button key={tab.value} id={`restriction-tab-${tab.value}`} type="button" role="tab"
          aria-selected={direction === tab.value} aria-controls="restriction-panel" tabIndex={direction === tab.value ? 0 : -1}
          onClick={() => selectDirection(tab.value)} onKeyDown={(event) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === 'Home' ? 'inbound' : event.key === 'End' || direction === 'inbound' ? 'outbound' : 'inbound';
            selectDirection(next);
            document.getElementById(`restriction-tab-${next}`)?.focus();
          }} className="h-11 border-b-2 border-slate-200 px-2.5 text-sm text-slate-600 hover:text-primary aria-selected:border-primary aria-selected:text-primary">{tab.label}</button>)}
      </div>
      <div key={direction} id="restriction-panel" role="tabpanel" aria-labelledby={`restriction-tab-${direction}`} className="grid gap-4 px-3 py-3 lg:grid-cols-[17.5rem_minmax(0,1fr)]">
        <section aria-label="黑名单列表" className="flex min-h-60 flex-col border border-slate-200">
          <div className="p-3">
            <button type="button" onClick={() => setNewList(true)} className="flex h-8 w-full items-center justify-center gap-1 rounded border border-dashed border-slate-300 text-sm text-slate-700 hover:border-primary hover:text-primary"><Plus size={15} />新建黑名单</button>
          </div>
          <div className="flex-1">
            {visibleLists.map((list) => <button key={list.id} type="button" aria-pressed={activeList?.id === list.id} onClick={() => selectList(list.id)}
              className="block w-full px-3 py-3 text-left hover:bg-slate-50 aria-pressed:bg-sky-100 aria-pressed:text-primary">
              <span className="block break-words text-sm font-medium">{list.name}</span>
              {list.description && <span className="mt-3 block break-words text-xs text-slate-500">描述：{list.description}</span>}
            </button>)}
          </div>
          <RestrictionPagination label="名单分页" count={directionalLists.length} current={listPageCount} size={listSize} sizes={LIST_PAGE_SIZES}
            onPageChange={setListPage} onSizeChange={(size) => { setListSize(size); setListPage(1); }} />
        </section>
        <section aria-label={activeList ? activeList.name + '的限制号码' : '限制号码'} className="min-w-0 border border-slate-200 px-3">
          {activeList ? <>
            <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-3">
              <form onSubmit={(event) => {
                event.preventDefault();
                setFilters({ ...filterDraft, phone: normalizeRestrictionPhone(filterDraft.phone) });
                changeNumberPage(1);
              }} className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 whitespace-nowrap text-sm text-slate-700">
                  限制来源
                  <select value={filterDraft.source} onChange={(event) => { const source = event.target.value; setFilterDraft({ ...filterDraft, source: source === 'manual' || source === 'refusal_detection' ? source : '' }); }} className={RESTRICTION_FIELD + ' min-w-32'}>
                    <option value="">全部来源</option>
                    <option value="manual">{RESTRICTION_SOURCES.manual}</option>
                    {direction === 'outbound' && <option value="refusal_detection">{RESTRICTION_SOURCES.refusal_detection}</option>}
                  </select>
                </label>
                <label className="flex items-center gap-2 whitespace-nowrap text-sm text-slate-700">
                  号码
                  <input type="search" value={filterDraft.phone} onChange={(event) => setFilterDraft({ ...filterDraft, phone: event.target.value })} placeholder="请输入电话号码" className={RESTRICTION_FIELD + ' max-w-40'} />
                </label>
                <button type="submit" className={RESTRICTION_SECONDARY}>搜索</button>
              </form>
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setNumberDialog({ kind: 'batch' })} className={RESTRICTION_PRIMARY}><Plus size={15} />智能添加</button>
                <button type="button" onClick={() => setNumberDialog({ kind: 'add' })} className={RESTRICTION_PRIMARY}><Plus size={15} />添加号码</button>
                <button type="button" disabled={!selectedIds.length} onClick={() => removeNumbers(selectedIds)} className={RESTRICTION_SECONDARY}>删除</button>
              </div>
            </div>
            {notice && <p role="status" className="px-3 pb-2 text-xs text-emerald-700">{notice}</p>}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm text-slate-700">
                <thead className="bg-slate-50 text-xs text-slate-600"><tr>
                  <th className="w-9 px-3 py-2" scope="col"><input type="checkbox" aria-label="选中本页号码" checked={allVisibleSelected} disabled={!visibleIds.length}
                    ref={(input) => { if (input) input.indeterminate = someVisibleSelected && !allVisibleSelected; }} onChange={(event) => setSelectedIds(event.target.checked ? visibleIds : [])} /></th>
                  {['号码', '添加时间', '解除限制时间', '限制范围', '限制来源', '限制原因', '操作'].map((label) => <th key={label} scope="col" className="whitespace-nowrap px-3 py-3 font-medium">{label}</th>)}
                </tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleNumbers.map((record) => <tr key={record.id} className="align-top hover:bg-slate-50">
                    <td className="px-3 py-3"><input type="checkbox" aria-label={'选择号码 ' + record.phone} checked={selectedIds.includes(record.id)} onChange={(event) => setSelectedIds((previous) => event.target.checked ? [...previous, record.id] : previous.filter((id) => id !== record.id))} /></td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">{record.phone}</td>
                    <td className="px-3 py-3 tabular-nums">{displayRestrictionTime(record.addedAt)}</td>
                    <td className="px-3 py-3 tabular-nums">{displayRestrictionTime(record.expiresAt)}</td>
                    <td className="px-3 py-3">{direction === 'inbound' ? '呼入' : RESTRICTION_SCOPES.filter((scope) => record.scopes.includes(scope.value)).map((scope) => scope.label).join('、')}</td>
                    <td className="px-3 py-3">{RESTRICTION_SOURCES[record.source]}</td>
                    <td className="min-w-40 max-w-sm break-words px-3 py-3">
                      <div>{record.reason || '—'}</div>
                      {record.sourceTask && <div className="mt-1 text-xs text-slate-500">外呼任务：{record.sourceTask.name}（{record.sourceTask.id}）</div>}
                      {record.sourceCallId && <div className="mt-1 break-all text-xs text-slate-500">Call ID：{onOpenCallRecord
                        ? <button type="button" onClick={() => onOpenCallRecord(record.sourceCallId!)} className="break-all text-left text-primary hover:underline">{record.sourceCallId}</button>
                        : record.sourceCallId}</div>}
                    </td>
                    <td className="px-3 py-3"><div className="flex gap-2 whitespace-nowrap text-xs">
                      <button type="button" onClick={() => setNumberDialog({ kind: 'edit', record })} className={LINK_STYLE}>编辑</button>
                      <button type="button" onClick={() => removeNumbers([record.id])} className={LINK_STYLE}>删除</button>
                    </div></td>
                  </tr>)}
                  {!visibleNumbers.length && <tr><td colSpan={8} className="px-3 py-10 text-center text-sm text-slate-500">{filters.phone || filters.source ? '未找到匹配的号码' : '暂无限制号码，可添加号码'}</td></tr>}
                </tbody>
              </table>
            </div>
            <RestrictionPagination label="号码分页" count={filteredNumbers.length} current={numberPageCount} size={numberSize} sizes={NUMBER_PAGE_SIZES}
              onPageChange={changeNumberPage} onSizeChange={(size) => { setNumberSize(size); changeNumberPage(1); }} />
          </> : <p className="p-8 text-center text-sm text-slate-500">请先新建黑名单</p>}
        </section>
      </div>
    </div>
    {newList && <RestrictionListDialog existingLists={directionalLists} direction={direction} onClose={() => setNewList(false)} onSave={createList} />}
    {numberDialog && activeList && <RestrictedNumberDialog list={activeList} batch={numberDialog.kind === 'batch'} editing={numberDialog.kind === 'edit' ? numberDialog.record : undefined}
      onClose={() => setNumberDialog(null)} onSave={saveNumbers} />}
  </div>;
}
