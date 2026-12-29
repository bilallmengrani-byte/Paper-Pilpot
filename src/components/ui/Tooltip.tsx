import { useId, useState, type ReactNode } from 'react';

export interface TooltipProps {
  content: string;
  children: ReactNode;
  side?: 'top' | 'right' | 'bottom';
}

const SIDE_CLASSES = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
  right: 'left-full top-1/2 -translate-y-1/2 ml-2.5',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
};

export function Tooltip({ content, children, side = 'top' }: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const tooltipId = useId();

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      <span aria-describedby={visible ? tooltipId : undefined}>{children}</span>
      {visible && (
        <span
          id={tooltipId}
          role="tooltip"
          className={[
            'pointer-events-none absolute z-50 w-max max-w-xs rounded-[var(--pp-radius-sm)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--pp-text-primary)] shadow-[var(--pp-shadow-md)]',
            SIDE_CLASSES[side],
          ].join(' ')}
        >
          {content}
        </span>
      )}
    </span>
  );
}
