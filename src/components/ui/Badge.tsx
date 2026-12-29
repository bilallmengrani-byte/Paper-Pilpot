import type { ReactNode } from 'react';

export type BadgeVariant = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral:
    'border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] text-[var(--pp-text-secondary)]',
  accent: 'border-[var(--pp-accent)]/30 bg-[var(--pp-accent-subtle)] text-[var(--pp-accent)]',
  success: 'border-[var(--pp-success)]/30 bg-[var(--pp-success)]/10 text-[var(--pp-success)]',
  warning: 'border-[var(--pp-warning)]/30 bg-[var(--pp-warning)]/10 text-[var(--pp-warning)]',
  danger: 'border-[var(--pp-danger)]/30 bg-[var(--pp-danger)]/10 text-[var(--pp-danger)]',
};

export function Badge({ children, variant = 'neutral', className = '' }: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-[var(--pp-radius-sm)] border px-2 py-0.5 text-xs font-medium leading-5',
        VARIANT_CLASSES[variant],
        className,
      ].join(' ')}
    >
      {children}
    </span>
  );
}
