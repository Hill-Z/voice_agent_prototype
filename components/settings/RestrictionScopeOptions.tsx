// 模板与限制号码表单共用的外呼范围选择。
import React from 'react';
import type { OutboundRestrictionScope } from '../../types';
import { RESTRICTION_SCOPES } from './callRestrictionsData';

interface RestrictionScopeOptionsProps {
  value: OutboundRestrictionScope[];
  onChange: (value: OutboundRestrictionScope[]) => void;
  errorId?: string;
}

// 允许单选或同时选择自动外呼和手动外呼。
export default function RestrictionScopeOptions({ value, onChange, errorId }: RestrictionScopeOptionsProps): React.JSX.Element {
  return <div role="group" aria-label="限制范围" aria-describedby={errorId} className="flex min-h-8 flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-700">
    {RESTRICTION_SCOPES.map(({ value: scope, label }) => (
      <label key={scope} className="inline-flex cursor-pointer items-center gap-2">
        <input type="checkbox" className="size-4 accent-primary" checked={value.includes(scope)} onChange={(event) => {
          onChange(event.target.checked ? [...value, scope] : value.filter((item) => item !== scope));
        }} />
        {label}
      </label>
    ))}
  </div>;
}
