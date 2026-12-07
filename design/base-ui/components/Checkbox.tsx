import * as React from 'react';
import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox';

export interface CheckboxProps extends Omit<React.ComponentProps<typeof BaseCheckbox.Root>, 'className' | 'children'> {
  children: React.ReactNode;
}

export function Checkbox({ children, ...props }: CheckboxProps) {
  return (
    <label className="cm-check-row">
      <BaseCheckbox.Root {...props} className="cm-check cm-paper cm-outline">
        <BaseCheckbox.Indicator>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </BaseCheckbox.Indicator>
      </BaseCheckbox.Root>
      {children}
    </label>
  );
}
