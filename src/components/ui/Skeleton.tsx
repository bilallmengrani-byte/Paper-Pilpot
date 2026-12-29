export interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={[
        'animate-pulse rounded-[var(--pp-radius-md)] bg-[var(--pp-surface-elevated)]',
        className,
      ].join(' ')}
    />
  );
}

export function SkeletonCard() {
  return (
    <div
      aria-hidden="true"
      className="rounded-[var(--pp-radius-lg)] border border-[var(--pp-border)] bg-[var(--pp-surface)] p-5"
    >
      <Skeleton className="h-4 w-36" />
      <Skeleton className="mt-3 h-3 w-full" />
      <Skeleton className="mt-2 h-3 w-4/5" />
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div
      aria-label="Loading records"
      role="status"
      className="divide-y divide-[var(--pp-border)] overflow-hidden rounded-[var(--pp-radius-lg)] border border-[var(--pp-border)] bg-[var(--pp-surface)]"
    >
      <div className="bg-[var(--pp-surface-elevated)] px-4 py-3">
        <Skeleton className="h-3.5 w-48" />
      </div>
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 px-4 py-3">
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-56 max-w-full" />
            <Skeleton className="h-3 w-36 max-w-full" />
          </div>
          <Skeleton className="h-7 w-20 shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonPage() {
  return (
    <div aria-label="Loading view" role="status" className="space-y-6">
      <div className="border-b border-[var(--pp-border)] pb-5">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="mt-3 h-8 w-64" />
        <Skeleton className="mt-2 h-4 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}
