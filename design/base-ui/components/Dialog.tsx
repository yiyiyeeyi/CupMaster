import * as React from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { Button } from './Button';

export interface ConfirmDialogProps {
  trigger: React.ReactElement;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}

/** 撕紙條樣式的對話框：微斜、撕邊、淡黑背景。 */
export function ConfirmDialog({ trigger, title, description, confirmLabel, cancelLabel = '取消', danger, onConfirm }: ConfirmDialogProps) {
  return (
    <BaseDialog.Root>
      <BaseDialog.Trigger render={trigger} />
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="cm-backdrop" />
        <BaseDialog.Popup className="cm-dialog cm-paper">
          <BaseDialog.Title className="cm-dialog-title">{title}</BaseDialog.Title>
          {description && <BaseDialog.Description className="cm-dialog-desc">{description}</BaseDialog.Description>}
          <div className="cm-dialog-actions">
            <BaseDialog.Close render={<Button variant="secondary">{cancelLabel}</Button>} />
            <BaseDialog.Close render={<Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>{confirmLabel}</Button>} />
          </div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
