import * as React from 'react';
import { Toggle } from '@base-ui/react/toggle';
import { cx } from './cx';

export interface ChipProps extends Omit<React.ComponentProps<typeof Toggle>, 'className'> { className?: string }

/** 可切換的選項（這杯想要：sweeter / cleaner…）。選中＝墨黑紙白字。 */
export function Chip({ className, ...props }: ChipProps) {
  return <Toggle {...props} className={cx('cm-chip cm-paper cm-outline', className)} />;
}
