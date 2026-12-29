import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidthClass?: string;
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidthClass = 'max-w-lg',
}: DialogProps) {
  const titleId = useId();
  const descId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const previousActive = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousActive?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div aria-hidden="true" onClick={onClose} className="fixed inset-0 bg-black/60" />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={[
          'relative z-10 w-full rounded-[var(--pp-radius-xl)] border border-[var(--pp-border)] bg-[var(--pp-surface)] shadow-[var(--pp-shadow-md)]',
          maxWidthClass,
        ].join(' ')}
      >
        <header className="flex items-start justify-between gap-4 border-b border-[var(--pp-border)] px-6 py-4">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-[var(--pp-text-primary)]">
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-1 text-xs text-[var(--pp-text-secondary)]">
                {description}
              </p>
            )}
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-8 w-8 items-center justify-center rounded-[var(--pp-radius-md)] text-[var(--pp-text-secondary)] hover:bg-[var(--pp-surface-elevated)] hover:text-[var(--pp-text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="px-6 py-5 text-sm text-[var(--pp-text-primary)]">{children}</div>

        {footer && (
          <footer className="flex items-center justify-end gap-2.5 border-t border-[var(--pp-border)] px-6 py-4">
            {footer}
          </footer>
        )}
      </section>
    </div>
  );
}
