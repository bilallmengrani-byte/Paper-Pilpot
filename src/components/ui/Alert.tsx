import type { ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export type AlertVariant = 'info' | 'success' | 'warning' | 'danger';

export interface AlertProps {
  variant?: AlertVariant;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

const VARIANT_CONFIG: Record<
  AlertVariant,
  { border: string; iconColor: string; label: string; Icon: typeof Info }
> = {
  info: {
    border: 'border-[var(--pp-accent)]/35',
    iconColor: 'text-[var(--pp-accent)]',
    label: 'Information',
    Icon: Info,
  },
  success: {
    border: 'border-[var(--pp-success)]/35',
    iconColor: 'text-[var(--pp-success)]',
    label: 'Success',
    Icon: CheckCircle2,
  },
  warning: {
    border: 'border-[var(--pp-warning)]/35',
    iconColor: 'text-[var(--pp-warning)]',
    label: 'Warning',
    Icon: AlertTriangle,
  },
  danger: {
    border: 'border-[var(--pp-danger)]/35',
    iconColor: 'text-[var(--pp-danger)]',
    label: 'Error',
    Icon: AlertCircle,
  },
};

export function Alert({
  variant = 'info',
  title,
  description,
  action,
  className = '',
}: AlertProps) {
  const { border, iconColor, label, Icon } = VARIANT_CONFIG[variant];

  return (
    <div
      role={variant === 'danger' || variant === 'warning' ? 'alert' : 'status'}
      className={[
        'flex flex-col gap-3 rounded-[var(--pp-radius-lg)] border bg-[var(--pp-surface)] p-4 sm:flex-row sm:items-start sm:justify-between',
        border,
        className,
      ].join(' ')}
    >
      <div className="flex items-start gap-3">
        <Icon aria-hidden="true" className={['mt-0.5 h-4 w-4 shrink-0', iconColor].join(' ')} />
        <div>
          <p className="text-sm font-medium text-[var(--pp-text-primary)]">
            <span className="sr-only">{label}: </span>
            {title}
          </p>
          {description && (
            <p className="mt-1 text-xs leading-relaxed text-[var(--pp-text-secondary)]">
              {description}
            </p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
