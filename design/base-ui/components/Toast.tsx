import * as React from 'react';
import { Toast } from '@base-ui/react/toast';

/** App 根部包一次：<ToastProvider>…</ToastProvider>。呼叫：const t = useToast(); t.add({ title: '已存進日誌' }) */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  return (
    <Toast.Provider timeout={3200}>
      {children}
      <Toast.Portal>
        <Toast.Viewport className="cm-toast-viewport">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

function ToastList() {
  const { toasts } = Toast.useToastManager();
  return toasts.map((t) => (
    <Toast.Root key={t.id} toast={t} className="cm-toast cm-paper">
      <Toast.Content>
        <Toast.Title className="cm-toast-title" />
        <Toast.Description className="cm-toast-desc" />
      </Toast.Content>
      <Toast.Close className="cm-toast-close" aria-label="關閉">✕</Toast.Close>
    </Toast.Root>
  ));
}

export const useToast = Toast.useToastManager;
