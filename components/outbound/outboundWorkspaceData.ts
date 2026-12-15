// 外呼任务页使用的模板、状态和操作日志演示数据。
import type { OutboundTask, OutboundTemplate } from '../../types';
import { BOT_INPUT_VARIABLES } from './outboundContactData';

export const OUTBOUND_MODE_LABELS: Record<OutboundTemplate['outboundMode'], string> = {
  ai_bot: '智呼机器人', predictive: '精准模式', preview: '预览模式',
  predictive_ivr: '精准 IVR 模式', ivr_only: '纯 IVR 模式',
};

export const OUTBOUND_STATUS_LABELS: Record<OutboundTask['status'], string> = {
  running: '运行中', paused: '已暂停', completed: '已完成', draft: '草稿', stopped: '已停止',
};

// 系统 IVR 管理暂未接入，选择项供原型演示。
export const OUTBOUND_IVR_OPTIONS = [
  { id: 'ivr-001', name: '售后服务 IVR' },
  { id: 'ivr-002', name: '业务咨询 IVR' },
];

export const INITIAL_OUTBOUND_TEMPLATES: OutboundTemplate[] = [
  { id: '967', name: '【官网勿动】-金融贷款受理-崔艳', remark: '', ivrMode: false, outboundMode: 'ai_bot', botConfigId: 'bot-finance-01', botName: '金融贷款机器人', botVersion: 'V12', botInputVariables: BOT_INPUT_VARIABLES, taskConcurrency: 5, botConcurrency: 5, callerIdType: 'number', callerIdValue: '02160592249', executionTimeId: '1888', blacklistId: 'default', maxRingDuration: 60, retryStrategy: 'retry_priority' },
  { id: '968', name: '【官网勿动】-金融拓客营销-孙琳', remark: '', ivrMode: false, outboundMode: 'ai_bot', botConfigId: 'bot-marketing-02', botName: '金融营销机器人', botVersion: 'V8', botInputVariables: BOT_INPUT_VARIABLES, taskConcurrency: 10, botConcurrency: 10, callerIdType: 'pool', callerIdValue: 'pool_shanghai', executionTimeId: '1888', blacklistId: 'default', maxRingDuration: 45, retryStrategy: 'first_priority', refusalDetection: { enabled: true, listIds: ['default'], scopes: ['auto_outbound', 'manual_outbound'] } },
  { id: '969', name: '售后服务回访', remark: '按键选择服务反馈', ivrMode: true, outboundMode: 'predictive_ivr', ivrFlowId: OUTBOUND_IVR_OPTIONS[0].id, taskConcurrency: 12, botConcurrency: 5, callerIdType: 'number', callerIdValue: '02160592249', executionTimeId: '1888', blacklistId: 'default', maxRingDuration: 60, retryStrategy: 'retry_priority' },
  { id: '970', name: '业务通知', remark: '播报业务办理通知', ivrMode: true, outboundMode: 'ivr_only', ivrFlowId: OUTBOUND_IVR_OPTIONS[1].id, taskConcurrency: 5, botConcurrency: 5, callerIdType: 'pool', callerIdValue: 'pool_shanghai', executionTimeId: '1888', blacklistId: 'default', maxRingDuration: 45, retryStrategy: 'first_priority' },
];

export interface OutboundLogEntry {
  id: string;
  time: string;
  operator: string;
  targetType: '外呼任务' | '外呼模板';
  targetName: string;
  action: string;
}

export type AddOutboundLog = (targetType: OutboundLogEntry['targetType'], targetName: string, action: string) => void;

// 固定日期格式，让列表、日志和日期筛选使用相同的本地时间口径。
export function formatOutboundTime(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}
