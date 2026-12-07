import * as React from 'react';
import { NumberField } from '@base-ui/react/number-field';

export interface StepperProps extends Omit<React.ComponentProps<typeof NumberField.Root>, 'className' | 'children'> {
  label: string;
  unit?: string;
}

/** − 數字 ＋（粉量、水量、水溫、格數）。按鈕 44×44，數字等寬。 */
export function Stepper({ label, unit, ...props }: StepperProps) {
  return (
    <NumberField.Root {...props}>
      <NumberField.Group className="cm-stepper">
        <NumberField.Decrement className="cm-stepper-btn cm-paper cm-outline" aria-label={`減少${label}`}>−</NumberField.Decrement>
        <NumberField.Input className="cm-stepper-input" aria-label={label} />
        {unit && <span className="cm-stepper-unit" aria-hidden="true">{unit}</span>}
        <NumberField.Increment className="cm-stepper-btn cm-paper cm-outline" aria-label={`增加${label}`}>+</NumberField.Increment>
      </NumberField.Group>
    </NumberField.Root>
  );
}
