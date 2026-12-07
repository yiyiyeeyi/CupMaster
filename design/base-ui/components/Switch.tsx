import * as React from 'react';
import { Switch as BaseSwitch } from '@base-ui/react/switch';

export interface SwitchProps extends Omit<React.ComponentProps<typeof BaseSwitch.Root>, 'className'> {
  /** 沒有可見標籤時一定要給 aria-label */
  'aria-label'?: string;
}

/** 開＝墨黑膠囊；關＝白紙＋淡錯位框。 */
export function Switch(props: SwitchProps) {
  return (
    <BaseSwitch.Root {...props} className="cm-switch cm-paper cm-outline">
      <BaseSwitch.Thumb className="cm-switch-thumb" />
    </BaseSwitch.Root>
  );
}
