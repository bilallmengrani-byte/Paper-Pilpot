import { useState, type FormEvent } from 'react';
import {
  APP_NAME,
  APP_TAGLINE,
  passwordRecoverySchema,
  signInEmailSchema,
  signUpEmailSchema,
} from '@paperpilot/shared';
import { Compass, Eye, EyeOff, KeyRound, LogIn, Moon, Sun, UserPlus } from 'lucide-react';
import { Alert, Button, Card, Input } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import {
  formatAuthError,
  requestPasswordRecovery,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../../lib/firebase';
import { useTheme } from '../../lib/theme';

type AuthMode = 'signin' | 'signup' | 'recover';

export function AuthView() {
  const { configError } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
    setFieldErrors({});
    setRecoveryNotice(null);
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setRecoveryNotice(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    setRecoveryNotice(null);

    if (mode === 'recover') {
      const parsed = passwordRecoverySchema.safeParse({ email });
      if (!parsed.success) {
        setFieldErrors({ email: parsed.error.issues[0]?.message ?? 'Enter a valid email.' });
        return;
      }
      setBusy(true);
      try {
        await requestPasswordRecovery(parsed.data.email);
        // Deliberately non-enumerating confirmation message.
        setRecoveryNotice(
          'If an account matches that email address, a password recovery link has been sent.',
        );
      } catch (err) {
        setError(formatAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === 'signup') {
      const parsed = signUpEmailSchema.safeParse({ displayName, email, password });
      if (!parsed.success) {
        const nextErrors: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] ?? 'form');
          if (!nextErrors[key]) nextErrors[key] = issue.message;
        }
        setFieldErrors(nextErrors);
        return;
      }
      setBusy(true);
      try {
        await signUpWithEmail(parsed.data.email, parsed.data.password, parsed.data.displayName);
      } catch (err) {
        setError(formatAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    const parsed = signInEmailSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }
    setBusy(true);
    try {
      await signInWithEmail(parsed.data.email, parsed.data.password);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--pp-bg)] text-[var(--pp-text-primary)]">
      <header className="flex h-[60px] items-center justify-between border-b border-[var(--pp-border)] bg-[var(--pp-surface)] px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] text-[var(--pp-accent)]">
            <Compass className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold tracking-wider uppercase">{APP_NAME}</span>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="flex h-9 items-center gap-2 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] px-3 text-xs font-medium text-[var(--pp-text-secondary)] hover:text-[var(--pp-text-primary)]"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
        </button>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-5">
          <div className="text-center">
            <h1 className="text-2xl font-semibold tracking-tight">
              {mode === 'signin'
                ? 'Sign in to PaperPilot'
                : mode === 'signup'
                  ? 'Create your PaperPilot account'
                  : 'Recover account access'}
            </h1>
            <p className="mt-1.5 text-sm text-[var(--pp-text-secondary)]">{APP_TAGLINE}</p>
          </div>

          {configError && (
            <Alert variant="danger" title="Configuration error" description={configError} />
          )}

          {error && <Alert variant="danger" title="Authentication error" description={error} />}

          {recoveryNotice && (
            <Alert variant="info" title="Check your inbox" description={recoveryNotice} />
          )}

          <Card padding="lg">
            {mode !== 'recover' && (
              <>
                <Button
                  variant="secondary"
                  className="w-full"
                  loading={busy}
                  disabled={Boolean(configError)}
                  leftIcon={<LogIn className="h-4 w-4" />}
                  onClick={handleGoogleSignIn}
                >
                  Continue with Google
                </Button>

                <div className="my-5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-[var(--pp-border)]" />
                  <span className="text-xs font-medium text-[var(--pp-text-muted)] uppercase">
                    or with email
                  </span>
                  <div className="h-px flex-1 bg-[var(--pp-border)]" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {mode === 'signup' && (
                <Input
                  label="Display name"
                  type="text"
                  autoComplete="name"
                  placeholder="How should we address you?"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  error={fieldErrors.displayName}
                  disabled={busy || Boolean(configError)}
                />
              )}

              <Input
                label="Email address"
                type="email"
                autoComplete="email"
                placeholder="student@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={fieldErrors.email}
                disabled={busy || Boolean(configError)}
              />

              {mode !== 'recover' && (
                <div className="space-y-1.5">
                  <div className="relative">
                    <Input
                      label="Password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      error={fieldErrors.password}
                      disabled={busy || Boolean(configError)}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-[30px] right-2.5 flex h-7 w-7 items-center justify-center rounded text-[var(--pp-text-muted)] hover:text-[var(--pp-text-primary)]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {mode === 'signin' && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => switchMode('recover')}
                        className="text-xs font-medium text-[var(--pp-accent)] hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                  )}
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                loading={busy}
                disabled={Boolean(configError)}
                leftIcon={
                  mode === 'signup' ? (
                    <UserPlus className="h-4 w-4" />
                  ) : mode === 'recover' ? (
                    <KeyRound className="h-4 w-4" />
                  ) : (
                    <LogIn className="h-4 w-4" />
                  )
                }
              >
                {mode === 'signin'
                  ? 'Sign in'
                  : mode === 'signup'
                    ? 'Create account'
                    : 'Send recovery link'}
              </Button>
            </form>

            <div className="mt-5 border-t border-[var(--pp-border)] pt-4 text-center text-xs text-[var(--pp-text-secondary)]">
              {mode === 'signin' ? (
                <>
                  New to PaperPilot?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="font-medium text-[var(--pp-accent)] hover:underline"
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="font-medium text-[var(--pp-accent)] hover:underline"
                  >
                    Back to sign in
                  </button>
                </>
              )}
            </div>
          </Card>

          <p className="text-center text-xs text-[var(--pp-text-muted)]">
            PaperPilot collects only minimal study preferences and is not affiliated with Cambridge
            International.
          </p>
        </div>
      </main>
    </div>
  );
}
