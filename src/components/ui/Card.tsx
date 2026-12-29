import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const PADDING_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export function Card({
  elevated = false,
  padding = 'md',
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={[
        'rounded-[var(--pp-radius-lg)] border border-[var(--pp-border)] shadow-[var(--pp-shadow-sm)]',
        elevated ? 'bg-[var(--pp-surface-elevated)]' : 'bg-[var(--pp-surface)]',
        PADDING_CLASSES[padding],
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={['mb-4 flex items-start justify-between gap-4', className].join(' ')}>
      {children}
    </div>
  );
}

export function CardTitle({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <h2 className={['text-base font-semibold text-[var(--pp-text-primary)]', className].join(' ')}>
      {children}
    </h2>
  );
}

export function CardDescription({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={['mt-1 text-xs leading-relaxed text-[var(--pp-text-secondary)]', className].join(
        ' ',
      )}
    >
      {children}
    </p>
  );
}
