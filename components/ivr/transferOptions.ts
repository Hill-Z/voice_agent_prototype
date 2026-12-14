// 复用原型中的转接目标，供机器人、意图节点与 Flow 节点使用。
export type TransferOption = { value: string; label: string };
type IvrTargetOption = TransferOption & { nodes: TransferOption[] };

export const DEFAULT_HUMAN_QUEUE_ID: string = 'queue_general';

export const HUMAN_QUEUE_OPTIONS: TransferOption[] = [
  { value: DEFAULT_HUMAN_QUEUE_ID, label: '通用客服' },
  { value: 'queue_vip', label: 'VIP专席' },
];

export const IVR_TARGET_OPTIONS: IvrTargetOption[] = [
  {
    value: 'ivr_general_queue',
    label: '通用人工队列',
    nodes: [
      { value: 'ivr_general_queue_entry', label: '入口节点' },
      { value: 'ivr_general_queue_wait', label: '人工排队' },
    ],
  },
  {
    value: 'ivr_expert',
    label: 'VIP 专属坐席',
    nodes: [
      { value: 'ivr_expert_entry', label: '入口节点' },
      { value: 'ivr_expert_transfer', label: 'VIP 转接' },
    ],
  },
  {
    value: 'ivr_complaint',
    label: '投诉建议专线',
    nodes: [
      { value: 'ivr_complaint_entry', label: '入口节点' },
      { value: 'ivr_complaint_route', label: '投诉分流' },
    ],
  },
];
