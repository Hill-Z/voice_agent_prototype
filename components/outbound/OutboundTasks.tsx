// 外呼任务列表、任务详情和任务表单，共用工作台提供的模板。
import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { OutboundTask, OutboundTemplate, ContactList, TaskVariableMapping } from '../../types';
import { Input, Label, Select } from '../ui/FormComponents';
import OutboundTaskDetail from './OutboundTaskDetail';
import { createDefaultMappings, OUTBOUND_CONTACT_LISTS } from './outboundContactData';
import { downloadCsv, toCsv } from '../billing/billingCsv';
import { formatOutboundTime, INITIAL_OUTBOUND_TEMPLATES, OUTBOUND_STATUS_LABELS } from './outboundWorkspaceData';
import type { AddOutboundLog } from './outboundWorkspaceData';

// 初始化任务采用创建时的模板配置，后续模板编辑不影响已建任务。
export const INITIAL_OUTBOUND_TASKS: OutboundTask[] = [
  {
    id: '84011',
    name: '语音机器人英文Demo视频-外呼任务',
    status: 'running',
    templateId: '967',
    templateSnapshot: INITIAL_OUTBOUND_TEMPLATES[0],
    totalContacts: 1,
    executedCount: 0,
    connectedCount: 0,
    unansweredCount: 0,
    seatAnsweredCount: 0,
    retryCount: 0,
    answeredNumberCount: 0,
    startType: 'manual',
    priority: 1,
    stopOnEmpty: false,
    contactListIds: ['1'],
    creator: 'Admin',
    createTime: '2026-01-29 10:55:27',
    currentConcurrency: 5,
    startTime: '2026-01-29 11:00:00',
    variableMappings: createDefaultMappings(['1']),
  },
  {
    id: '83957',
    name: '泰康01-外呼任务',
    status: 'paused',
    templateId: '968',
    templateSnapshot: INITIAL_OUTBOUND_TEMPLATES[1],
    totalContacts: 2,
    executedCount: 2,
    connectedCount: 2,
    unansweredCount: 0,
    seatAnsweredCount: 0,
    retryCount: 2,
    answeredNumberCount: 2,
    startType: 'scheduled',
    priority: 1,
    stopOnEmpty: true,
    contactListIds: ['2'],
    creator: '张三',
    createTime: '2026-01-28 09:30:00',
    currentConcurrency: 0,
    startTime: '2026-01-28 10:00:00',
    variableMappings: createDefaultMappings(['2']),
  }
];

const MOCK_CONTACT_LISTS: ContactList[] = OUTBOUND_CONTACT_LISTS;

const TASK_COUNTS = [
  ['totalContacts', '客户数'], ['executedCount', '已执行客户数'], ['connectedCount', '客户接听'],
  ['unansweredCount', '未接听客户数'], ['seatAnsweredCount', '坐席接听'], ['retryCount', '尝试次数'],
  ['answeredNumberCount', '接听号码数'],
] as const;
const STATUS_CLASSES: Record<OutboundTask['status'], string> = {
  running: 'bg-blue-50 text-blue-700 ring-blue-200', paused: 'bg-amber-50 text-amber-700 ring-amber-200',
  completed: 'bg-green-50 text-green-700 ring-green-200', draft: 'bg-slate-50 text-slate-600 ring-slate-200',
  stopped: 'bg-slate-100 text-slate-600 ring-slate-200',
};
const FILTER_FIELD = 'h-9 rounded border border-slate-200 bg-white px-2.5 text-sm text-slate-700 focus:border-primary focus:outline-none';
const SECONDARY_BUTTON = 'h-9 whitespace-nowrap rounded border border-slate-200 px-3.5 text-sm text-slate-700 hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50';

interface TaskFilters {
  status: string;
  from: string;
  to: string;
  keyword: string;
}

interface OutboundTasksProps {
  tasks: OutboundTask[];
  setTasks: React.Dispatch<React.SetStateAction<OutboundTask[]>>;
  templates: OutboundTemplate[];
  addLog: AddOutboundLog;
}

// 在原有任务详情和表单之间切换，列表和导出使用同一份筛选结果。
export default function OutboundTasks({ tasks, setTasks, templates, addLog }: OutboundTasksProps): React.JSX.Element {
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const selectedTask = tasks.find((task) => task.id === selectedTaskId);
  const [filterDraft, setFilterDraft] = useState<TaskFilters>({ status: '', from: '', to: '', keyword: '' });
  const [filters, setFilters] = useState<TaskFilters>(filterDraft);
  const filteredTasks = tasks.filter((task) => {
    const day = task.createTime?.slice(0, 10) ?? '';
    return (!filters.status || task.status === filters.status)
      && (!filters.from || day >= filters.from) && (!filters.to || (day !== '' && day <= filters.to))
      && task.name.toLocaleLowerCase().includes(filters.keyword);
  });
  
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingTask, setEditingTask] = useState<OutboundTask | null>(null);
  
  // 保留任务表单的原有默认值。
  const [formData, setFormData] = useState<Partial<OutboundTask>>({
    name: '',
    templateId: '',
    startType: 'manual',
    priority: 1,
    stopOnEmpty: false,
      contactListIds: []
  });

  // 编辑时带入原任务；新建时清空上一次的表单。
  const handleOpenModal = (task?: OutboundTask): void => {
    if (task) {
      setEditingTask(task);
      setFormData({ ...task });
    } else {
      setEditingTask(null);
      setFormData({
        name: '',
        templateId: '',
        startType: 'manual',
        priority: 1,
        stopOnEmpty: false,
        contactListIds: []
      });
    }
    setIsModalOpen(true);
  };

  const savedTemplate = editingTask?.templateId === formData.templateId ? editingTask?.templateSnapshot : undefined;
  const selectedTemplate = savedTemplate ?? templates.find((item) => item.id === formData.templateId);

  // 修改任务配置时保留统计值、创建人、创建时间和原模板快照。
  const handleSave = (): void => {
    const name = formData.name?.trim();
    if (!name) return alert('请输入任务名称');
    if (!selectedTemplate) return alert('请选择外呼模板');
    if (!formData.contactListIds?.length) return alert('请添加联系单');
    const missingRequired = (selectedTemplate.botInputVariables || []).some((variable) => variable.required && formData.contactListIds?.some((listId) => !formData.variableMappings?.find((mapping) => mapping.contactListId === listId && mapping.variableName === variable.name && mapping.sourceFieldKey)));
    if (missingRequired) return alert('请完成机器人必填输入变量的映射');

    const newTask: OutboundTask = {
      id: Date.now().toString(), status: 'draft', executedCount: 0, connectedCount: 0,
      unansweredCount: 0, seatAnsweredCount: 0, retryCount: 0, answeredNumberCount: 0,
      creator: 'Admin', createTime: formatOutboundTime(new Date()), currentConcurrency: 0,
      ...editingTask,
      name, templateId: selectedTemplate.id, templateSnapshot: selectedTemplate,
      startType: formData.startType ?? 'manual', priority: formData.priority ?? 1,
      stopOnEmpty: formData.stopOnEmpty ?? false, endTime: formData.endTime, remark: formData.remark,
      contactListIds: formData.contactListIds, variableMappings: formData.variableMappings,
      totalContacts: formData.contactListIds.reduce((count, id) => count + (MOCK_CONTACT_LISTS.find((list) => list.id === id)?.records?.length ?? 0), 0),
    };

    if (editingTask) {
      setTasks(prev => prev.map(t => t.id === editingTask.id ? newTask : t));
    } else {
      setTasks(prev => [newTask, ...prev]);
    }
    addLog('外呼任务', name, editingTask ? '编辑' : '新建');
    if (!editingTask) {
      const cleared: TaskFilters = { status: '', from: '', to: '', keyword: '' };
      setFilterDraft(cleared);
      setFilters(cleared);
    }
    setIsModalOpen(false);
  };

  // 运行中的任务须先暂停或停止，避免误删正在执行的任务。
  const handleDelete = (task: OutboundTask): void => {
    if (task.status === 'running') return;
    if (confirm('确认删除该任务吗？')) {
      setTasks(prev => prev.filter(t => t.id !== task.id));
      addLog('外呼任务', task.name, '删除');
    }
  };

  // 任务状态变更后同时记录操作。
  const updateTaskStatus = (task: OutboundTask, status: OutboundTask['status']): void => {
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status } : t));
    addLog('外呼任务', task.name, { running: '启动', paused: '暂停', stopped: '停止', completed: '完成', draft: '恢复草稿' }[status]);
  };

  // 每次添加尚未选中的联系单，移除后也能正常加回。
  const addContactList = (): void => {
    const nextId = MOCK_CONTACT_LISTS.find((list) => !formData.contactListIds?.includes(list.id))?.id;
    if (nextId) {
       setFormData({
         ...formData,
         contactListIds: [...(formData.contactListIds || []), nextId],
         variableMappings: [...(formData.variableMappings || []), ...createDefaultMappings([nextId])],
       });
    }
  };

  // 移除联系单时同步移除其变量映射。
  const removeContactList = (id: string): void => {
    setFormData({ ...formData, contactListIds: formData.contactListIds?.filter(lid => lid !== id), variableMappings: formData.variableMappings?.filter((mapping) => mapping.contactListId !== id) });
  };

  // 存储一条联系单字段与机器人变量的映射。
  const updateMapping = (contactListId: string, variableName: string, sourceFieldKey: string): void => {
    const current = formData.variableMappings || [];
    const next: TaskVariableMapping[] = current.some((item) => item.contactListId === contactListId && item.variableName === variableName)
      ? current.map((item) => item.contactListId === contactListId && item.variableName === variableName ? { ...item, sourceFieldKey } : item)
      : [...current, { contactListId, variableName, sourceFieldKey }];
    setFormData({ ...formData, variableMappings: next });
  };

  // 读取原型中的联系单字段定义及联系人示例。
  const getContactListById = (id: string): ContactList | undefined => MOCK_CONTACT_LISTS.find((list) => list.id === id);

  // 导出当前搜索结果，统计列与列表使用同一口径。
  const handleExport = (): void => {
    const rows = filteredTasks.map((task) => [
      task.id, task.name, OUTBOUND_STATUS_LABELS[task.status], ...TASK_COUNTS.map(([key]) => String(task[key] ?? '')),
    ]);
    downloadCsv('外呼任务.csv', toCsv(['ID', '名称', '状态', ...TASK_COUNTS.map(([, label]) => label)], rows));
  };

  return (
    <div>
      {selectedTask ? (
        <OutboundTaskDetail
          key={selectedTask.id}
          task={selectedTask}
          template={selectedTask.templateSnapshot ?? templates.find((template) => template.id === selectedTask.templateId)}
          contactLists={MOCK_CONTACT_LISTS}
          onBack={() => setSelectedTaskId(null)}
          onUpdateStatus={(status) => updateTaskStatus(selectedTask, status)}
          onEdit={() => handleOpenModal(selectedTask)}
        />
      ) : (
        <div className="p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <form className="flex flex-wrap items-center gap-x-4 gap-y-2" onSubmit={(event) => {
              event.preventDefault();
              setFilters({ ...filterDraft, keyword: filterDraft.keyword.trim().toLocaleLowerCase() });
            }}>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                任务状态
                <select value={filterDraft.status} className={FILTER_FIELD} onChange={(event) => setFilterDraft({ ...filterDraft, status: event.target.value })}>
                  <option value="">全部状态</option>
                  {Object.entries(OUTBOUND_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <div role="group" aria-label="任务创建时间" className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
                <span>创建时间</span>
                <input type="date" aria-label="开始日期" value={filterDraft.from} max={filterDraft.to || undefined} className={FILTER_FIELD} onChange={(event) => setFilterDraft({ ...filterDraft, from: event.target.value })} />
                <span className="text-slate-400">至</span>
                <input type="date" aria-label="结束日期" value={filterDraft.to} min={filterDraft.from || undefined} className={FILTER_FIELD} onChange={(event) => setFilterDraft({ ...filterDraft, to: event.target.value })} />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 whitespace-nowrap text-sm text-slate-700">
                  外呼任务名称
                  <input type="search" placeholder="请输入名称" value={filterDraft.keyword} className={FILTER_FIELD + ' w-36'} onChange={(event) => setFilterDraft({ ...filterDraft, keyword: event.target.value })} />
                </label>
                <button type="submit" className={SECONDARY_BUTTON}>搜索</button>
              </div>
            </form>
            <div className="ml-auto flex items-center gap-2">
              <button type="button" onClick={handleExport} disabled={!filteredTasks.length} className={SECONDARY_BUTTON}>导出</button>
              <button type="button" onClick={() => handleOpenModal()} className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded bg-primary px-3.5 text-sm font-medium text-white hover:brightness-95">
                <Plus size={15} />新建外呼任务
              </button>
            </div>
          </div>
          <div className="overflow-x-auto rounded border border-slate-200">
            <table className="w-full min-w-[980px] whitespace-nowrap text-left text-sm text-slate-700">
              <thead className="bg-slate-50 text-xs text-slate-600"><tr>
                {['ID', '名称', '状态', ...TASK_COUNTS.map(([, label]) => label)].map((label) => <th key={label} scope="col" className="px-3 py-3 font-medium">{label}</th>)}
                <th scope="col" className="sticky right-0 bg-slate-50 px-3 py-3 text-center font-medium">操作</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTasks.map((task) => (
                  <tr key={task.id} className="group hover:bg-blue-50/50">
                    <td className="px-3 py-3 tabular-nums text-slate-500">{task.id}</td>
                    <td className="max-w-[220px] truncate px-3 py-3 font-medium text-slate-800" title={task.name}>{task.name}</td>
                    <td className="px-3 py-3"><span className={'rounded px-1.5 py-0.5 text-xs ring-1 ring-inset ' + STATUS_CLASSES[task.status]}>{OUTBOUND_STATUS_LABELS[task.status]}</span></td>
                    {TASK_COUNTS.map(([key]) => <td className="px-3 py-3 tabular-nums" key={key}>{task[key] ?? '—'}</td>)}
                    <td className="sticky right-0 bg-white px-3 py-3 group-hover:bg-blue-50"><div className="flex justify-center gap-3 text-xs">
                      <button type="button" onClick={() => setSelectedTaskId(task.id)} className="text-primary hover:underline">查看</button>
                      <button type="button" onClick={() => handleOpenModal(task)} disabled={task.status === 'running'} className="text-primary hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline">编辑</button>
                      <button type="button" onClick={() => handleDelete(task)} disabled={task.status === 'running'} className="text-primary hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline">删除</button>
                    </div></td>
                  </tr>
                ))}
                {!filteredTasks.length && <tr><td colSpan={TASK_COUNTS.length + 4} className="p-8 text-center text-slate-500">{tasks.length ? '未找到匹配的外呼任务' : '暂无外呼任务'}</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isModalOpen && (
         <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-xl shadow-2xl w-[800px] max-h-[90vh] overflow-hidden flex flex-col">
               <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                  <h3 className="text-base font-bold text-slate-800">
                     {editingTask ? '编辑外呼任务' : '新建外呼任务'}
                  </h3>
                  <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                     <X size={20} />
                  </button>
               </div>
               
               <div className="flex-1 overflow-y-auto p-8 space-y-8">
                  {/* Task Settings */}
                  <section>
                     <h4 className="text-sm font-bold text-slate-800 mb-4 pb-2 border-b border-slate-100">任务设置</h4>
                     <div className="space-y-5">
                        <Select 
                           label="外呼模板"
                           aria-label="外呼模板"
                           required
                           options={[
                              {label: '请选择外呼模板', value: ''},
                              ...templates.map(t => ({ label: t.id === savedTemplate?.id ? savedTemplate.name : t.name, value: t.id }))
                           ]}
                           value={formData.templateId}
                           onChange={(e) => setFormData({...formData, templateId: e.target.value})}
                        />
                        {selectedTemplate?.botConfigId && (
                          <div className="flex items-center justify-between rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm">
                            <div><span className="text-slate-500">绑定机器人：</span><span className="font-bold text-slate-800">{selectedTemplate.botName}</span><span className="ml-2 rounded bg-white px-2 py-0.5 text-xs text-blue-600">{selectedTemplate.botVersion}</span></div>
                            <span className="text-xs text-slate-500">任务保存时固定当前版本</span>
                          </div>
                        )}
                        <Input 
                           label="任务名称"
                           aria-label="任务名称"
                           required
                           value={formData.name}
                           onChange={(e) => setFormData({...formData, name: e.target.value})}
                        />
                        <Label label="备注" />
                        <textarea 
                           className="w-full px-3 py-2 border border-slate-300 rounded focus:border-primary outline-none text-sm h-16 resize-none mb-4"
                           placeholder="请输入备注"
                           value={formData.remark}
                           onChange={(e) => setFormData({...formData, remark: e.target.value})}
                        />
                        
                        <div className="space-y-2">
                           <Label label="启动方式" required />
                           <div className="flex items-center space-x-6">
                              <label className="flex items-center cursor-pointer">
                                 <input type="radio" className="mr-2" checked={formData.startType === 'manual'} onChange={() => setFormData({...formData, startType: 'manual'})} />
                                 <span className="text-sm text-slate-700">手动启动</span>
                              </label>
                              <label className="flex items-center cursor-pointer">
                                 <input type="radio" className="mr-2" checked={formData.startType === 'scheduled'} onChange={() => setFormData({...formData, startType: 'scheduled'})} />
                                 <span className="text-sm text-slate-700">定时启动</span>
                              </label>
                              <label className="flex items-center cursor-pointer">
                                 <input type="radio" className="mr-2" checked={formData.startType === 'periodic'} onChange={() => setFormData({...formData, startType: 'periodic'})} />
                                 <span className="text-sm text-slate-700">周期启动</span>
                              </label>
                           </div>
                        </div>

                        <div className="grid grid-cols-2 gap-6">
                           <Input label="任务结束时间" type="date" value={formData.endTime} onChange={(e) => setFormData({...formData, endTime: e.target.value})} />
                           <Input label="任务优先级" type="number" value={formData.priority} onChange={(e) => setFormData({...formData, priority: parseInt(e.target.value)})} />
                        </div>

                        <div className="flex items-center space-x-2">
                           <input type="checkbox" className="rounded border-slate-300" checked={formData.stopOnEmpty} onChange={(e) => setFormData({...formData, stopOnEmpty: e.target.checked})} />
                           <span className="text-sm text-slate-600">无联系人自动停止</span>
                        </div>
                     </div>
                  </section>

                  {/* Contact List */}
                  <section>
                     <h4 className="text-sm font-bold text-slate-800 mb-4 pb-2 border-b border-slate-100">联系单</h4>
                     <div className="border border-slate-200 rounded-lg overflow-hidden mb-4">
                        <table className="w-full text-left">
                           <thead className="bg-slate-50 border-b border-slate-100">
                              <tr>
                                 <th className="px-4 py-2 text-xs font-bold text-slate-500">联系单</th>
                                 <th className="px-4 py-2 text-xs font-bold text-slate-500">优先级</th>
                                 <th className="px-4 py-2 text-xs font-bold text-slate-500 text-right">操作</th>
                              </tr>
                           </thead>
                           <tbody className="divide-y divide-slate-100">
                              {formData.contactListIds?.map(lid => {
                                 const list = getContactListById(lid);
                                 if (!list) return null;
                                 return (
                                    <tr key={lid}>
                                       <td className="px-4 py-2 text-sm text-slate-700">{list.name}</td>
                                       <td className="px-4 py-2 text-sm text-slate-600">1</td>
                                       <td className="px-4 py-2 text-right">
                                          <button onClick={() => removeContactList(lid)} className="text-slate-400 hover:text-red-500"><Trash2 size={14} /></button>
                                       </td>
                                    </tr>
                                 );
                              })}
                              {(!formData.contactListIds || formData.contactListIds.length === 0) && (
                                 <tr>
                                    <td colSpan={3} className="px-4 py-6 text-center text-xs text-slate-400">暂无联系单</td>
                                 </tr>
                              )}
                           </tbody>
                        </table>
                     </div>
                     <button 
                        onClick={addContactList}
                        className="w-full py-2 border border-dashed border-slate-300 rounded text-slate-500 text-sm hover:border-primary hover:text-primary transition-all"
                     >
                        + 添加联系单
                     </button>
                  </section>

                  {Boolean(selectedTemplate?.botInputVariables?.length) && Boolean(formData.contactListIds?.length) && (
                    <section>
                      <div className="mb-3 flex items-end justify-between border-b border-slate-100 pb-2">
                        <div><h4 className="text-sm font-bold text-slate-800">机器人输入变量</h4><p className="mt-1 text-xs text-slate-500">将每个联系单字段映射为话术中的标准变量，带 * 的变量必须完成绑定。</p></div>
                        <span className="text-xs text-emerald-600">启动前自动校验</span>
                      </div>
                      <div className="space-y-4">
                        {formData.contactListIds?.map((listId) => {
                          const list = getContactListById(listId);
                          if (!list) return null;
                          return (
                            <div key={listId} className="overflow-hidden rounded-lg border border-slate-200">
                              <div className="border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700">{list.name}</div>
                              <table className="w-full text-left"><thead><tr className="border-b border-slate-100"><th className="px-4 py-2 text-xs text-slate-500">机器人输入</th><th className="px-4 py-2 text-xs text-slate-500">联系单字段</th><th className="px-4 py-2 text-xs text-slate-500">示例值</th><th className="px-4 py-2 text-xs text-slate-500">状态</th></tr></thead>
                                <tbody className="divide-y divide-slate-100">{(selectedTemplate?.botInputVariables || []).map((variable) => {
                                  const mapping = formData.variableMappings?.find((item) => item.contactListId === listId && item.variableName === variable.name);
                                  const sourceField = list.fieldDefinitions?.find((field) => field.key === mapping?.sourceFieldKey);
                                  const sample = list.records?.[0];
                                  const sampleValue = sourceField?.key === 'customer_name' ? sample?.customerName : sourceField?.key === 'phone_number' ? sample?.phoneNumber : sourceField ? sample?.values[sourceField.key] : null;
                                  return <tr key={variable.name}><td className="px-4 py-3"><div className="text-sm font-medium text-slate-700">{variable.description?.split('，')[0]}{variable.required && <span className="ml-1 text-red-500">*</span>}</div><code className="text-xs text-slate-400">{`{{${variable.name}}}`}</code></td><td className="px-4 py-3"><select value={mapping?.sourceFieldKey || ''} onChange={(event) => updateMapping(listId, variable.name, event.target.value)} className="w-full rounded border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-primary"><option value="">请选择字段</option>{list.fieldDefinitions?.map((field) => <option key={field.key} value={field.key}>{field.name}（{field.type}）</option>)}</select></td><td className="px-4 py-3 text-sm text-slate-500">{sampleValue === null || sampleValue === undefined ? variable.defaultValue || '-' : String(sampleValue)}</td><td className="px-4 py-3"><span className={`rounded px-2 py-1 text-xs ${mapping?.sourceFieldKey ? 'bg-emerald-50 text-emerald-600' : variable.required ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-500'}`}>{mapping?.sourceFieldKey ? '已映射' : variable.required ? '待配置' : '可选'}</span></td></tr>;
                                })}</tbody>
                              </table>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}
               </div>

               <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end space-x-3">
                  <button onClick={() => setIsModalOpen(false)} className="px-4 py-2 border border-slate-300 rounded text-slate-600 text-sm hover:bg-white">
                     取消
                  </button>
                  <button onClick={handleSave} className="px-4 py-2 bg-primary text-white rounded text-sm font-bold hover:bg-sky-600 shadow-sm">
                     保存
                  </button>
               </div>
            </div>
         </div>
      )}
    </div>
  );
}
