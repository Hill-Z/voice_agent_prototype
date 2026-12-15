// 限制名单、号码与来源的本地演示数据，供系统设置和外呼模板共用。
import type { CallRestrictionDuration, OutboundRestrictionScope } from '../../types';

export type RestrictionDirection = 'inbound' | 'outbound';
export type RestrictionSource = 'manual' | 'refusal_detection';

export interface RestrictedNumber {
  id: string;
  phone: string;
  addedAt: string;
  expiresAt: string;
  scopes: OutboundRestrictionScope[];
  source: RestrictionSource;
  // 禁呼识别的三种留痕缺一不可：哪个任务、哪一通电话、客户说了什么。
  // 只留任务名，事后无法核对是哪一通电话触发的；只留 Call ID，又不知道任务归属。
  sourceTask?: { id: string; name: string };
  sourceCallId?: string;
  reason: string;
}

export interface CallRestrictionList {
  id: string;
  direction: RestrictionDirection;
  name: string;
  description: string;
  scopes?: OutboundRestrictionScope[]; // 名单生效范围，禁呼识别按类型筛选名单时使用
  numbers: RestrictedNumber[];
}

export const DEFAULT_OUTBOUND_RESTRICTION_LIST_ID = 'default';

export const RESTRICTION_SCOPES: { value: OutboundRestrictionScope; label: string }[] = [
  { value: 'auto_outbound', label: '自动外呼' },
  { value: 'manual_outbound', label: '手动外呼' },
];

export const RESTRICTION_SOURCES: Record<RestrictionSource, string> = {
  manual: '手工输入',
  refusal_detection: '外呼任务 · 禁呼识别',
};

export const INITIAL_CALL_RESTRICTION_LISTS: CallRestrictionList[] = [
  {
    id: DEFAULT_OUTBOUND_RESTRICTION_LIST_ID, direction: 'outbound', name: '默认黑名单', description: '默认呼出限制名单',
    scopes: ['auto_outbound', 'manual_outbound'],
    numbers: [
      // 业务 83957「泰康01-外呼任务」的这通外呼，客户在 3 月 20 日 14:14 明确要求停止来电。
      { id: 'refusal-example', phone: '15527562690', addedAt: '2026-03-20T14:14:12', expiresAt: '', scopes: ['auto_outbound', 'manual_outbound'], source: 'refusal_detection', sourceTask: { id: '83957', name: '泰康01-外呼任务' }, sourceCallId: '08a7ebe7-6e5d-43ce-8f49-ebf87f3e34f7', reason: '客户表示“以后不要再打了，再打就投诉”。' },
      // 这条示例按模板设置限制自动外呼一年。
      { id: 'refusal-auto-only', phone: '17625941334', addedAt: '2026-03-20T11:21:20', expiresAt: '2027-03-20T11:21:20', scopes: ['auto_outbound'], source: 'refusal_detection', sourceTask: { id: '83957', name: '泰康01-外呼任务' }, sourceCallId: 'c24cdc8c-1d8f-45f6-8635-03d3ab6949ae', reason: '客户要求停止自动外呼，可接受人工回访。' },
      { id: 'manual-example', phone: '+12025550108', addedAt: '2026-12-14T15:27:08', expiresAt: '', scopes: ['auto_outbound', 'manual_outbound'], source: 'manual', reason: '客户通过客服申请免打扰。' },
    ],
  },
  { id: 'complaint-opt-outs', direction: 'outbound', name: '投诉风险号码', description: '用于登记明确拒绝后续来电的号码', scopes: ['auto_outbound', 'manual_outbound'], numbers: [] },
  { id: 'marketing-opt-outs', direction: 'outbound', name: '营销免扰名单', description: '只拦营销类自动外呼，人工回访仍可拨打', scopes: ['auto_outbound'], numbers: [] },
  { id: 'inbound-default', direction: 'inbound', name: '默认黑名单', description: '默认呼入限制名单', numbers: [] },
];

// 历史名单没有配生效范围时，按两种外呼都生效处理，避免旧数据把名单变成"永不匹配"。
export function restrictionListScopes(list: CallRestrictionList): OutboundRestrictionScope[] {
  if (list.scopes && list.scopes.length) return list.scopes;
  return list.direction === 'outbound' ? RESTRICTION_SCOPES.map((scope) => scope.value) : [];
}

// 把限制范围拼成可读文案，列表和模板摘要共用同一套写法。
export function restrictionScopeLabel(scopes: OutboundRestrictionScope[]): string {
  if (!scopes.length) return '未设置';
  return RESTRICTION_SCOPES.filter((scope) => scopes.includes(scope.value)).map((scope) => scope.label).join('、');
}

// 去掉排版用的空格、括号及连字符，保留国际号码前缀。
export function normalizeRestrictionPhone(phone: string): string {
  return phone.trim().replace(/[\s()-]/g, '');
}

// 统一显示添加时间和解除限制时间。
export function displayRestrictionTime(time: string): string {
  return time ? time.replace('T', ' ') : '永久限制';
}

// 定时限制从添加时算起，按月、年计算时将月底日期收至目标月最后一天。
export function restrictionExpiry(start: Date, duration: CallRestrictionDuration): Date | undefined {
  if (duration.unit === 'permanent') return undefined;
  const { unit, amount } = duration;
  const elapsedMinutes = { minute: 1, hour: 60, day: 1440, week: 10080 };
  if (unit !== 'month' && unit !== 'year') {
    return new Date(start.getTime() + amount * elapsedMinutes[unit] * 60_000);
  }
  const end = new Date(start);
  const startDay = end.getDate();
  end.setDate(1);
  end.setMonth(end.getMonth() + amount * (unit === 'year' ? 12 : 1));
  const lastDay = new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate();
  end.setDate(Math.min(startDay, lastDay));
  return end;
}
