import * as React from 'react';
import { Field as BaseField } from '@base-ui/react/field';
import { Input as BaseInput } from '@base-ui/react/input';

export interface TextFieldProps extends Omit<React.ComponentProps<typeof BaseInput>, 'className'> {
  label: string;
  description?: string;
  /** 驗證失敗時顯示；也可交給 Base UI 的 validity 自動判斷 */
  error?: string;
  invalid?: boolean;
}

/** 標籤＋底線輸入框＋說明＋錯誤訊息。字級 16，手機不會放大。 */
export function TextField({ label, description, error, invalid, disabled, name, ...input }: TextFieldProps) {
  return (
    <BaseField.Root className="cm-field" invalid={invalid} disabled={disabled} name={name}>
      <BaseField.Label className="cm-label">{label}</BaseField.Label>
      <BaseInput {...input} className="cm-input" />
      {description && <BaseField.Description className="cm-desc">{description}</BaseField.Description>}
      {error && <BaseField.Error className="cm-error" match={invalid ? true : undefined}>{error}</BaseField.Error>}
    </BaseField.Root>
  );
}
