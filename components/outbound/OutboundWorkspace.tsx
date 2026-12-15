// 将任务、模板和操作日志组织在同一个页面，切换标签时保留列表状态。
import React, { useState } from 'react';
import type { BotConfiguration, OutboundTask, OutboundTemplate } from '../../types';
import OutboundTasks, { INITIAL_OUTBOUND_TASKS } from './OutboundTasks';
import OutboundTemplates from './OutboundTemplates';
import { formatOutboundTime, INITIAL_OUTBOUND_TEMPLATES } from './outboundWorkspaceData';
import type { AddOutboundLog, OutboundLogEntry } from './outboundWorkspaceData';
import type { CallRestrictionList } from '../settings/callRestrictionsData';

const OUTBOUND_TABS = [
  { id: 'tasks', label: '外呼任务' },
  { id: 'templates', label: '外呼模板' },
  { id: 'logs', label: '操作日志' },
] as const;
type OutboundTab = typeof OUTBOUND_TABS[number]['id'];

interface OutboundWorkspaceProps {
  bots: BotConfiguration[];
  restrictionLists: CallRestrictionList[];
}

// 保持三个标签页的列表实例，任务和模板使用同一份数据。
export default function OutboundWorkspace({ bots, restrictionLists }: OutboundWorkspaceProps): React.JSX.Element {
  const [activeTab, setActiveTab] = useState<OutboundTab>('tasks');
  const [tasks, setTasks] = useState<OutboundTask[]>(INITIAL_OUTBOUND_TASKS);
  const [templates, setTemplates] = useState<OutboundTemplate[]>(INITIAL_OUTBOUND_TEMPLATES);
  const [logs, setLogs] = useState<OutboundLogEntry[]>(() => INITIAL_OUTBOUND_TASKS.map((task): OutboundLogEntry => ({
    id: `create-${task.id}`, time: task.createTime ?? '', operator: task.creator ?? 'Admin',
    targetType: '外呼任务', targetName: task.name, action: '新建',
  })));

  // 记录本次预览中成功完成的操作。
  const addLog: AddOutboundLog = (targetType, targetName, action) => {
    const entry = { id: crypto.randomUUID(), time: formatOutboundTime(new Date()), operator: 'Admin', targetType, targetName, action };
    setLogs((current) => [entry, ...current]);
  };

  // 左右方向键及 Home、End 按标签顺序切换并移动焦点。
  const handleTabKey = (event: React.KeyboardEvent<HTMLButtonElement>, index: number): void => {
    const last = OUTBOUND_TABS.length - 1;
    const positions = { ArrowLeft: index === 0 ? last : index - 1, ArrowRight: index === last ? 0 : index + 1, Home: 0, End: last };
    const next = positions[event.key as keyof typeof positions];
    if (typeof next !== 'number') return;
    event.preventDefault();
    const tab = OUTBOUND_TABS[next].id;
    setActiveTab(tab);
    document.getElementById(`outbound-tab-${tab}`)?.focus();
  };

  return (
    <div className="min-h-full px-4 py-4 lg:px-6">
      <div className="rounded-lg border border-slate-200 bg-white">
        <div role="tablist" aria-label="外呼任务管理" className="flex items-center gap-5 border-b border-slate-200 px-4 sm:gap-7 sm:px-5">
          {OUTBOUND_TABS.map((tab, index) => (
            <button key={tab.id} type="button" role="tab" id={`outbound-tab-${tab.id}`} aria-controls={`outbound-panel-${tab.id}`}
              aria-selected={activeTab === tab.id} tabIndex={activeTab === tab.id ? 0 : -1}
              onClick={() => setActiveTab(tab.id)} onKeyDown={(event) => handleTabKey(event, index)}
              className="h-12 whitespace-nowrap border-b-2 border-transparent px-1 text-sm text-slate-600 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary aria-selected:border-primary aria-selected:font-semibold aria-selected:text-primary">
              {tab.label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id="outbound-panel-tasks" aria-labelledby="outbound-tab-tasks" hidden={activeTab !== 'tasks'}>
          <OutboundTasks tasks={tasks} setTasks={setTasks} templates={templates} addLog={addLog} />
        </div>
        <div role="tabpanel" id="outbound-panel-templates" aria-labelledby="outbound-tab-templates" hidden={activeTab !== 'templates'}>
          <OutboundTemplates bots={bots} templates={templates} setTemplates={setTemplates} tasks={tasks} addLog={addLog} restrictionLists={restrictionLists} />
        </div>
        <div role="tabpanel" id="outbound-panel-logs" aria-labelledby="outbound-tab-logs" hidden={activeTab !== 'logs'} className="p-4 sm:p-5">
          <div className="overflow-x-auto rounded border border-slate-200">
            <table className="w-full whitespace-nowrap text-left text-sm text-slate-700">
              <thead className="bg-slate-50 text-xs text-slate-600"><tr>
                {['操作时间', '操作人', '对象类型', '对象名称', '操作'].map((label) => <th key={label} scope="col" className="px-4 py-3 font-medium">{label}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 tabular-nums">{log.time}</td><td className="px-4 py-3">{log.operator}</td>
                  <td className="px-4 py-3">{log.targetType}</td><td className="px-4 py-3">{log.targetName}</td><td className="px-4 py-3">{log.action}</td>
                </tr>)}
                {!logs.length && <tr><td colSpan={5} className="p-8 text-center text-slate-500">暂无操作日志</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
