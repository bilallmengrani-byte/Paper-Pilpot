import type { ReactNode } from 'react';

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  badge?: ReactNode;
  actions?: ReactNode;
}

export function EmptyState({ icon, title, description, badge, actions }: EmptyStateProps) {
  return (
    <section className="flex flex-col items-start rounded-[var(--pp-radius-lg)] border border-[var(--pp-border)] bg-[var(--pp-surface)] p-6 sm:p-8">
      <div className="flex h-10 w-10 items-center justify-center rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] text-[var(--pp-accent)]">
        <span aria-hidden="true">{icon}</span>
      </div>

      {badge && <div className="mt-4">{badge}</div>}

      <h2 className="mt-4 text-lg font-semibold text-[var(--pp-text-primary)]">{title}</h2>
      <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[var(--pp-text-secondary)]">
        {description}
      </p>

      {actions && <div className="mt-5 flex flex-wrap items-center gap-3">{actions}</div>}
    </section>
  );
}
