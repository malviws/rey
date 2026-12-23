'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Copy, Loader2, type LucideIcon } from 'lucide-react';
import type { UiError } from '@/lib/clientFetch';
import { buttonClass, type ButtonSize, type ButtonVariant } from './buttonClass';

/** Small building blocks shared by all pages. */

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  Icon?: LucideIcon;
  busy?: boolean;
}

export function Button({
  variant,
  size = 'sm',
  Icon,
  busy = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const icon = size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';
  return (
    <button type={type} disabled={disabled || busy} className={`${buttonClass(variant, size)} ${className}`} {...rest}>
      {busy ? <Spinner className={icon} /> : Icon && <Icon className={icon} aria-hidden />}
      {children}
    </button>
  );
}

export function Spinner({ className = 'h-4 w-4' }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden />;
}

/** What Rey is doing right now, for work that takes a while. */
export function Working({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="flex items-center gap-2.5 text-sm text-muted">
      <Spinner className="h-4 w-4 text-accent" />
      <span>{children}</span>
    </div>
  );
}

export function ErrorNote({ error, onRetry }: { error: UiError; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-urgent/30 bg-urgent-tint px-3.5 py-3 text-sm text-ink">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-urgent" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="break-words">{error.message}</p>
        {(error.setupUrl || onRetry) && (
          <div className="mt-2 flex gap-4 text-xs font-medium">
            {error.setupUrl && (
              // A plain link: the settings page starts with a full page load.
              <a href={error.setupUrl} className="text-accent underline underline-offset-2">
                Open Settings
              </a>
            )}
            {onRetry && (
              <button type="button" onClick={onRetry} className="text-ink underline underline-offset-2">
                Try again
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Copies text and says so. If the browser refuses, it says that too. */
export function CopyButton({
  text,
  label = 'Copy',
  variant,
  size,
  iconOnly = false,
  onCopied,
}: {
  text: string;
  label?: string;
  /** Shows just the icon. The label is still there for a tooltip and screen readers. */
  iconOnly?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
  onCopied?: () => void;
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
      onCopied?.();
    } catch {
      setState('failed');
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 2000);
  }

  return (
    <Button
      variant={variant}
      size={size}
      Icon={state === 'copied' ? Check : Copy}
      onClick={copy}
      title={iconOnly ? label : undefined}
    >
      <span aria-live="polite" className={iconOnly && state !== 'failed' ? 'sr-only' : undefined}>
        {state === 'copied' ? 'Copied' : state === 'failed' ? 'Copying was blocked' : label}
      </span>
    </Button>
  );
}

/** Small capital heading above a group. */
export function Eyebrow({ children, className = 'text-muted' }: { children: React.ReactNode; className?: string }) {
  return <div className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${className}`}>{children}</div>;
}

/** A dashed box for places where there is nothing yet. */
export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-white p-8 text-center text-sm text-muted">
      {children}
    </div>
  );
}
