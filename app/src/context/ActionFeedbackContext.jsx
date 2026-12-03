import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { IconClose } from '../components/Icons';

const ActionFeedbackContext = createContext(null);

const ACTION_BADGES = {
  deleted: {
    label: 'DELETED',
    icon: 'fas fa-trash-alt',
    accent: '#ef4444',
    bgSoft: 'rgba(239, 68, 68, 0.14)',
  },
  uploaded: {
    label: 'UPLOADED',
    icon: 'fas fa-cloud-upload-alt',
    accent: '#38bdf8',
    bgSoft: 'rgba(56, 189, 248, 0.14)',
  },
  submitted: {
    label: 'SUBMITTED',
    icon: 'fas fa-paper-plane',
    accent: '#10b981',
    bgSoft: 'rgba(16, 185, 129, 0.14)',
  },
  created: {
    label: 'CREATED',
    icon: 'fas fa-plus-circle',
    accent: '#10b981',
    bgSoft: 'rgba(16, 185, 129, 0.14)',
  },
  updated: {
    label: 'SAVED',
    icon: 'fas fa-check-circle',
    accent: '#10b981',
    bgSoft: 'rgba(16, 185, 129, 0.14)',
  },
  exported: {
    label: 'EXPORTED',
    icon: 'fas fa-file-export',
    accent: '#a855f7',
    bgSoft: 'rgba(168, 85, 247, 0.14)',
  },
  imported: {
    label: 'IMPORTED',
    icon: 'fas fa-file-import',
    accent: '#22c55e',
    bgSoft: 'rgba(34, 197, 94, 0.14)',
  },
  refunded: {
    label: 'REFUNDED',
    icon: 'fas fa-undo-alt',
    accent: '#f59e0b',
    bgSoft: 'rgba(245, 158, 11, 0.14)',
  },
  error: {
    label: 'ERROR',
    icon: 'fas fa-exclamation-triangle',
    accent: '#ef4444',
    bgSoft: 'rgba(239, 68, 68, 0.16)',
  },
  info: {
    label: 'NOTICE',
    icon: 'fas fa-check-circle',
    accent: '#10b981',
    bgSoft: 'rgba(16, 185, 129, 0.14)',
  },
};

export function inferActionCategory(message = '', explicitType = '') {
  if (explicitType && ACTION_BADGES[explicitType]) return explicitType;
  const m = String(message).toLowerCase();
  if (m.includes('error') || m.includes('failed') || m.includes('invalid') || m.includes('denied')) {
    return 'error';
  }
  if (m.includes('delete') || m.includes('removed') || m.includes('cleared')) {
    return 'deleted';
  }
  if (m.includes('upload') || m.includes('minio') || m.includes('webp')) {
    return 'uploaded';
  }
  if (m.includes('import')) {
    return 'imported';
  }
  if (m.includes('export') || m.includes('print') || m.includes('download')) {
    return 'exported';
  }
  if (m.includes('refund')) {
    return 'refunded';
  }
  if (
    m.includes('submit') ||
    m.includes('placed') ||
    m.includes('confirmed') ||
    m.includes('broadcast') ||
    m.includes('sent') ||
    m.includes('issued')
  ) {
    return 'submitted';
  }
  if (m.includes('created') || m.includes('added')) {
    return 'created';
  }
  if (
    m.includes('updated') ||
    m.includes('saved') ||
    m.includes('published') ||
    m.includes('hidden') ||
    m.includes('toggled') ||
    m.includes('marked') ||
    m.includes('duplicated') ||
    m.includes('recorded') ||
    m.includes('applied')
  ) {
    return 'updated';
  }
  return 'info';
}

export function ActionFeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notifyAction = useCallback(
    (input, explicitCategory = '') => {
      if (!input) return;
      const isObj = typeof input === 'object';
      const message = isObj ? input.message || input.title : String(input);
      if (!message) return;
      const category = inferActionCategory(
        message,
        isObj ? input.category || input.type : explicitCategory
      );
      const title = isObj ? input.title : '';
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      setToasts((prev) => [...prev.slice(-3), { id, message, title, category }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  // Listen to global custom events so non-context helpers (MinioImageUploader, DocumentTools) trigger rich toasts automatically
  useEffect(() => {
    const handleGlobalEvent = (e) => {
      if (e.detail) {
        notifyAction(e.detail);
      }
    };
    window.addEventListener('gwe:action-notify', handleGlobalEvent);
    return () => window.removeEventListener('gwe:action-notify', handleGlobalEvent);
  }, [notifyAction]);

  const confirmAction = useCallback((options = {}) => {
    let opts = options;
    if (typeof options === 'string') {
      const lower = options.toLowerCase();
      if (lower.startsWith('delete') || lower.startsWith('remove')) {
        opts = {
          title: 'Confirm Deletion',
          message: options,
          detail: 'This action is permanent and will be recorded in the audit log.',
          confirmText: lower.startsWith('remove') ? 'Yes, Remove' : 'Yes, Delete',
          variant: 'danger',
        };
      } else if (lower.startsWith('cancel')) {
        opts = { title: 'Confirm Cancellation', message: options, confirmText: 'Yes, Cancel It', cancelText: 'Keep', variant: 'warning' };
      } else if (lower.includes('refund')) {
        opts = { title: 'Confirm Refund', message: options, confirmText: 'Issue Refund', variant: 'warning', badge: 'Financial Action' };
      } else {
        opts = { title: 'Confirm Action', message: options, confirmText: 'Confirm', variant: 'primary' };
      }
    }

    return new Promise((resolve) => {
      setConfirmState({
        title: opts.title || 'Confirm Action',
        message: opts.message || 'Are you sure you want to proceed with this action?',
        detail: opts.detail || '',
        confirmText: opts.confirmText || 'Confirm',
        cancelText: opts.cancelText || 'Cancel',
        variant: opts.variant || 'danger', // 'danger' | 'warning' | 'primary' | 'success'
        badge: opts.badge || (opts.variant === 'danger' ? 'Destructive Action' : 'Confirmation Required'),
        resolve,
      });
    });
  }, []);

  const handleConfirmChoice = (choice) => {
    if (confirmState?.resolve) {
      confirmState.resolve(choice);
    }
    setConfirmState(null);
  };

  useEffect(() => {
    if (!confirmState) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        handleConfirmChoice(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <ActionFeedbackContext.Provider value={{ notifyAction, confirmAction }}>
      {children}

      {/* Floating Categorized Action Notification Stack (Deleted, Uploaded, Submitted, Updated, Exported, etc.) */}
      {toasts.length > 0 && (
        <div className="gwe-action-toast-stack" role="status" aria-live="polite">
          {toasts.map((t) => {
            const meta = ACTION_BADGES[t.category] || ACTION_BADGES.info;
            return (
              <div
                key={t.id}
                className={`gwe-action-toast is-${t.category}`}
                style={{ '--gwe-toast-accent': meta.accent, '--gwe-toast-soft': meta.bgSoft }}
              >
                <div className="gwe-action-toast-icon">
                  <i className={meta.icon}></i>
                </div>
                <div className="gwe-action-toast-body">
                  <div className="gwe-action-toast-top">
                    <span className="gwe-action-toast-badge">{meta.label}</span>
                    {t.title && <strong className="gwe-action-toast-title">{t.title}</strong>}
                  </div>
                  <div className="gwe-action-toast-msg">{t.message}</div>
                </div>
                <button
                  type="button"
                  className="gwe-action-toast-close"
                  onClick={() => dismissToast(t.id)}
                  aria-label="Dismiss notification"
                >
                  <IconClose size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Branded Enterprise Action Confirmation Modal (Replaces native browser window.confirm) */}
      {confirmState && (
        <div
          className="gw-modal-backdrop gwe-confirm-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleConfirmChoice(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="gwe-confirm-modal-title"
        >
          <div className={`gwe-confirm-modal-card is-${confirmState.variant}`}>
            <button
              type="button"
              className="gw-modal-close"
              onClick={() => handleConfirmChoice(false)}
              aria-label="Cancel confirmation"
            >
              <IconClose size={16} />
            </button>

            <div className="gwe-confirm-modal-head">
              <div className={`gwe-confirm-modal-icon is-${confirmState.variant}`}>
                <i
                  className={
                    confirmState.variant === 'danger'
                      ? 'fas fa-trash-alt'
                      : confirmState.variant === 'warning'
                      ? 'fas fa-exclamation-triangle'
                      : confirmState.variant === 'success'
                      ? 'fas fa-check-circle'
                      : 'fas fa-shield-alt'
                  }
                ></i>
              </div>
              <div>
                <span className={`gwe-confirm-modal-badge is-${confirmState.variant}`}>
                  {confirmState.badge}
                </span>
                <h4 id="gwe-confirm-modal-title" className="gwe-confirm-modal-title">
                  {confirmState.title}
                </h4>
              </div>
            </div>

            <p className="gwe-confirm-modal-msg">{confirmState.message}</p>

            {confirmState.detail && (
              <div className="gwe-confirm-modal-detail">{confirmState.detail}</div>
            )}

            <div className="gwe-confirm-modal-actions">
              <button
                type="button"
                className="gwe-confirm-btn is-cancel"
                onClick={() => handleConfirmChoice(false)}
              >
                {confirmState.cancelText}
              </button>
              <button
                type="button"
                className={`gwe-confirm-btn is-${confirmState.variant}`}
                onClick={() => handleConfirmChoice(true)}
                autoFocus
              >
                <i
                  className={
                    confirmState.variant === 'danger'
                      ? 'fas fa-trash-alt'
                      : 'fas fa-check'
                  }
                ></i>
                <span>{confirmState.confirmText}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </ActionFeedbackContext.Provider>
  );
}

export function emitGlobalActionNotice(detail) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gwe:action-notify', { detail }));
  }
}

export function useActionFeedback() {
  const ctx = useContext(ActionFeedbackContext);
  if (!ctx) {
    return {
      notifyAction: (msg, cat) => emitGlobalActionNotice({ message: msg, category: cat }),
      confirmAction: async (opts) =>
        window.confirm(typeof opts === 'string' ? opts : opts?.message || 'Confirm?'),
    };
  }
  return ctx;
}
