import { useId, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';

export interface SelectOption {
  label: string;
  value: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
  helperText?: string;
  error?: string;
  placeholder?: string;
}

export function Select({
  label,
  options,
  helperText,
  error,
  placeholder,
  id,
  className = '',
  disabled,
  ...rest
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const helperId = helperText ? `${selectId}-helper` : undefined;
  const errorId = error ? `${selectId}-error` : undefined;
  const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={selectId} className="text-xs font-medium text-[var(--pp-text-secondary)]">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={selectId}
          disabled={disabled}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          className={[
            'h-10 w-full appearance-none rounded-[var(--pp-radius-md)] border bg-[var(--pp-surface)] pr-9 pl-3 text-sm text-[var(--pp-text-primary)]',
            'transition-colors duration-150',
            'focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--pp-focus-ring)]',
            'disabled:cursor-not-allowed disabled:opacity-50',
            error
              ? 'border-[var(--pp-danger)]'
              : 'border-[var(--pp-border)] hover:border-[var(--pp-border-strong)]',
            className,
          ].join(' ')}
          {...rest}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[var(--pp-text-muted)]"
        />
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-xs text-[var(--pp-danger)]">
          {error}
        </p>
      )}
      {!error && helperText && (
        <p id={helperId} className="text-xs text-[var(--pp-text-muted)]">
          {helperText}
        </p>
      )}
    </div>
  );
}
