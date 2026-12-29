import { useState, type FormEvent, type ReactNode } from 'react';
import {
  APP_NAME,
  APP_TAGLINE,
  passwordRecoverySchema,
  signInEmailSchema,
  signUpEmailSchema,
} from '@paperpilot/shared';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  Mail,
  Moon,
  Sun,
  UserPlus,
} from 'lucide-react';
import { Alert, Button, Card, Input } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import {
  extractFirebaseErrorCode,
  formatAuthError,
  getFirebaseConsoleUrls,
  requestPasswordRecovery,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../../lib/firebase';
import { useTheme } from '../../lib/theme';

type AuthMode = 'signin' | 'signup' | 'recover';

function getAuthErrorTitle(code: string): string {
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled';
    case 'auth/popup-blocked':
      return 'Sign-in popup blocked';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in did not finish';
    case 'auth/unauthorized-domain':
      return 'Preview domain not authorized';
    case 'auth/network-request-failed':
      return 'Connection problem';
    case 'auth/too-many-requests':
      return 'Too many attempts';
    case 'auth/user-disabled':
      return 'Account disabled';
    default:
      return 'Authentication error';
  }
}

export function AuthView() {
  const { configError, dbConnected } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [emailExpanded, setEmailExpanded] = useState(false);
  const [mode, setMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string>('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);

  const consoleUrls = getFirebaseConsoleUrls();

  const clearFeedback = () => {
    setError(null);
    setErrorCode('');
    setFieldErrors({});
    setRecoveryNotice(null);
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    clearFeedback();
  };

  const captureAuthError = (err: unknown) => {
    setErrorCode(extractFirebaseErrorCode(err));
    setError(formatAuthError(err));
  };

  const handleGoogleSignIn = async () => {
    clearFeedback();
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      captureAuthError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    clearFeedback();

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
        captureAuthError(err);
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
        captureAuthError(err);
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
      captureAuthError(err);
    } finally {
      setBusy(false);
    }
  };

  let errorAction: ReactNode = null;
  if (errorCode === 'auth/operation-not-allowed' && consoleUrls.authProviders) {
    errorAction = (
      <a
        href={consoleUrls.authProviders}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--pp-text-primary)] hover:border-[var(--pp-accent)]"
      >
        <span>Open Sign-in Methods</span>
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
    );
  } else if (errorCode === 'auth/unauthorized-domain' && consoleUrls.authSettings) {
    errorAction = (
      <a
        href={consoleUrls.authSettings}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--pp-text-primary)] hover:border-[var(--pp-accent)]"
      >
        <span>Authorized Domains</span>
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
    );
  }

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
              {!emailExpanded || mode === 'signin'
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

          {dbConnected === false && !configError && (
            <Alert
              variant="warning"
              title="Cloud Firestore appears offline"
              description="We could not reach Cloud Firestore right now. Check your internet connection before signing in."
            />
          )}

          {error && (
            <Alert
              variant="danger"
              title={getAuthErrorTitle(errorCode)}
              description={error}
              action={errorAction}
            />
          )}

          {recoveryNotice && (
            <Alert variant="info" title="Check your inbox" description={recoveryNotice} />
          )}

          <Card padding="lg">
            <div className="space-y-3">
              <Button
                variant="primary"
                className="w-full"
                loading={busy}
                disabled={Boolean(configError)}
                leftIcon={<LogIn className="h-4 w-4" />}
                onClick={handleGoogleSignIn}
              >
                Continue with Google
              </Button>
              <p className="text-center text-xs text-[var(--pp-text-muted)]">
                Google Sign-In is ready immediately for your student workspace.
              </p>
            </div>

            <div className="mt-5 border-t border-[var(--pp-border)] pt-4">
              <button
                type="button"
                aria-expanded={emailExpanded}
                onClick={() => {
                  setEmailExpanded((prev) => !prev);
                  clearFeedback();
                }}
                className="flex w-full items-center justify-between rounded-[var(--pp-radius-md)] px-2 py-1.5 text-xs font-medium text-[var(--pp-text-secondary)] hover:bg-[var(--pp-surface-elevated)] hover:text-[var(--pp-text-primary)]"
              >
                <span className="inline-flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign in or register with email</span>
                </span>
                {emailExpanded ? (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              {emailExpanded && (
                <div className="mt-4 space-y-4">
                  <p className="rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] px-3 py-2 text-xs leading-relaxed text-[var(--pp-text-secondary)]">
                    Email/Password requires enabling the{' '}
                    <span className="font-medium text-[var(--pp-text-primary)]">
                      Email/Password
                    </span>{' '}
                    provider once in{' '}
                    {consoleUrls.authProviders ? (
                      <a
                        href={consoleUrls.authProviders}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-[var(--pp-accent)] hover:underline"
                      >
                        Firebase Console → Authentication → Sign-in method
                      </a>
                    ) : (
                      'Firebase Console → Authentication → Sign-in method'
                    )}
                    .
                  </p>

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
                            placeholder={
                              mode === 'signup' ? 'At least 8 characters' : 'Enter password'
                            }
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
                      variant="secondary"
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
                        ? 'Sign in with email'
                        : mode === 'signup'
                          ? 'Create account'
                          : 'Send recovery link'}
                    </Button>
                  </form>

                  <div className="border-t border-[var(--pp-border)] pt-3 text-center text-xs text-[var(--pp-text-secondary)]">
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
                </div>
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
