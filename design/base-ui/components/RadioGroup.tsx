import * as React from 'react';
import { RadioGroup as BaseRadioGroup } from '@base-ui/react/radio-group';
import { Radio } from '@base-ui/react/radio';

export interface RadioOption { value: string; label: React.ReactNode; hint?: React.ReactNode; disabled?: boolean }

export interface RadioGroupProps extends Omit<React.ComponentProps<typeof BaseRadioGroup>, 'className' | 'children'> {
  options: RadioOption[];
}

/** 列表式單選（例：沖法 4:6 / 粕谷 / 自訂）。整列可點，右邊是紙做的圓點。 */
export function RadioGroup({ options, ...props }: RadioGroupProps) {
  return (
    <BaseRadioGroup {...props} className="cm-radio-group">
      {options.map((o) => (
        <label key={o.value} className="cm-radio-row">
          <span>
            {o.label}
            {o.hint && <span className="cm-desc" style={{ display: 'block' }}>{o.hint}</span>}
          </span>
          <Radio.Root value={o.value} disabled={o.disabled} className="cm-radio cm-paper cm-outline">
            <Radio.Indicator className="cm-radio-dot" />
          </Radio.Root>
        </label>
      ))}
    </BaseRadioGroup>
  );
}
