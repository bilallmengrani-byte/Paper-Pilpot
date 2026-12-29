import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  leftAdornment?: ReactNode;
}

export function Input({
  label,
  helperText,
  error,
  leftAdornment,
  id,
  className = '',
  disabled,
  ...rest
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helperId = helperText ? `${inputId}-helper` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-xs font-medium text-[var(--pp-text-secondary)]">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {leftAdornment && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 text-[var(--pp-text-muted)]"
          >
            {leftAdornment}
          </span>
        )}
        <input
          id={inputId}
          disabled={disabled}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          className={[
            'h-10 w-full rounded-[var(--pp-radius-md)] border bg-[var(--pp-surface)] text-sm text-[var(--pp-text-primary)]',
            'placeholder:text-[var(--pp-text-muted)] transition-colors duration-150',
            'focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--pp-focus-ring)]',
            'disabled:cursor-not-allowed disabled:opacity-50',
            leftAdornment ? 'pl-9 pr-3' : 'px-3',
            error
              ? 'border-[var(--pp-danger)]'
              : 'border-[var(--pp-border)] hover:border-[var(--pp-border-strong)]',
            className,
          ].join(' ')}
          {...rest}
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

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export function Textarea({
  label,
  helperText,
  error,
  id,
  className = '',
  disabled,
  rows = 4,
  ...rest
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const helperId = helperText ? `${textareaId}-helper` : undefined;
  const errorId = error ? `${textareaId}-error` : undefined;
  const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={textareaId} className="text-xs font-medium text-[var(--pp-text-secondary)]">
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        rows={rows}
        disabled={disabled}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        className={[
          'w-full rounded-[var(--pp-radius-md)] border bg-[var(--pp-surface)] p-3 text-sm text-[var(--pp-text-primary)]',
          'placeholder:text-[var(--pp-text-muted)] transition-colors duration-150',
          'focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--pp-focus-ring)]',
          'disabled:cursor-not-allowed disabled:opacity-50',
          error
            ? 'border-[var(--pp-danger)]'
            : 'border-[var(--pp-border)] hover:border-[var(--pp-border-strong)]',
          className,
        ].join(' ')}
        {...rest}
      />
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
