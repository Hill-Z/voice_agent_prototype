// 智呼机器人坐席的呼入弹性并发原型，展示开关和费率规则。
import React from 'react';
import { Switch } from '../ui/FormComponents';

const CAPACITY_MULTIPLIER: number = 3;
const RATE_MULTIPLIER: number = 2;

interface InboundBurstPrototypeProps {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}

// 贴合并发概览展示开关、开启后的容量和费率。
export default function InboundBurstPrototype({ enabled, onChange }: InboundBurstPrototypeProps): React.JSX.Element {
  return (
    <div className="flex items-center gap-4">
      <div>
        <p className="text-sm font-medium text-slate-800">呼入弹性并发</p>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          开启后总并发最高为基础并发的 {CAPACITY_MULTIPLIER} 倍，超额通话按标准费率的 {RATE_MULTIPLIER} 倍计费。
        </p>
      </div>
      <div className="shrink-0">
        <Switch label="" ariaLabel="启用呼入弹性并发" checked={enabled} onChange={onChange} compact />
      </div>
    </div>
  );
}
