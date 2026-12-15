// 外呼模板与手工添加号码共用的限制时长控件。
import React from 'react';
import type { CallRestrictionDuration } from '../../types';

const DURATION_OPTIONS = [
  { unit: 'permanent', label: '永久限制' },
  { unit: 'minute', label: '分' },
  { unit: 'hour', label: '时' },
  { unit: 'day', label: '天' },
  { unit: 'week', label: '周' },
  { unit: 'month', label: '月' },
  { unit: 'year', label: '年' },
] as const;

interface RestrictionDurationFieldProps {
  value: CallRestrictionDuration;
  onChange: (value: CallRestrictionDuration) => void;
  fieldClass: string;
}

// 按时间限制时显示数量输入，永久限制只保存单位。
export default function RestrictionDurationField({ value, onChange, fieldClass }: RestrictionDurationFieldProps): React.JSX.Element {
  return <div className="flex gap-2">
    <select aria-label="限制时长" className={fieldClass + (value.unit === 'permanent' ? '' : ' max-w-40')} value={value.unit} onChange={(event) => {
      const option = DURATION_OPTIONS.find(({ unit }) => unit === event.target.value);
      if (!option) return;
      onChange(option.unit === 'permanent' ? { unit: option.unit } : { unit: option.unit, amount: value.unit === 'permanent' ? 0 : value.amount });
    }}>
      {DURATION_OPTIONS.map(({ unit, label }) => <option key={unit} value={unit}>{label}</option>)}
    </select>
    {value.unit !== 'permanent' && <input type="number" required min={1} max={9999} step={1}
      aria-label="具体时长" placeholder="请输入具体时长" className={fieldClass} value={value.amount || ''}
      onChange={(event) => onChange({ unit: value.unit, amount: Number(event.target.value) })} />}
  </div>;
}
