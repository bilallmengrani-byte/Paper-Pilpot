import { useState, type FormEvent } from 'react';
import {
  EXAM_BOARDS,
  QUALIFICATIONS,
  profileUpdateSchema,
  type ExamBoard,
  type Profile,
  type ProfileUpdatePayload,
  type Qualification,
} from '@paperpilot/shared';
import { Database, LogOut, RefreshCw, Save, ShieldCheck, User } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  PageHeader,
  Select,
  SkeletonCard,
} from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { formatAppError, formatAuthError } from '../../lib/firebase';
import { useRouter } from '../../lib/router';

const COMMON_TIMEZONES = [
  'UTC',
  'Europe/London',
  'Asia/Karachi',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Kuala_Lumpur',
  'Asia/Kolkata',
  'Africa/Cairo',
  'Africa/Johannesburg',
  'America/New_York',
];

function ProfilePreferencesForm({
  profile,
  onSave,
}: {
  profile: Profile;
  onSave: (input: ProfileUpdatePayload) => Promise<Profile>;
}) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [board, setBoard] = useState<ExamBoard>(profile.board);
  const [qualification, setQualification] = useState<Qualification>(profile.qualification);
  const [timezone, setTimezone] = useState(profile.timezone);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(String(profile.dailyGoalMinutes));

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const timezoneOptions = Array.from(new Set([timezone, ...COMMON_TIMEZONES]))
    .filter(Boolean)
    .map((tz) => ({ label: tz, value: tz }));

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setSaveMessage(null);
    setSaveError(null);
    setFieldErrors({});

    const parsed = profileUpdateSchema.safeParse({
      displayName,
      board,
      qualification,
      timezone,
      dailyGoalMinutes,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      await onSave(parsed.data);
      setSaveMessage('Your profile preferences were saved to Firestore.');
    } catch (error) {
      setSaveError(formatAppError(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {saveMessage && <Alert variant="success" title="Profile updated" description={saveMessage} />}
      {saveError && <Alert variant="danger" title="Save failed" description={saveError} />}

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Study Preferences</CardTitle>
            <CardDescription>
              Non-sensitive academic preferences stored in your private Firestore profile document.
              PaperPilot never collects date of birth or exact location.
            </CardDescription>
          </div>
          <Badge variant="neutral">Owner-only</Badge>
        </CardHeader>

        <form onSubmit={handleSave} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
              label="Display name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              error={fieldErrors.displayName}
              disabled={saving}
              maxLength={80}
            />

            <Select
              label="Examination board"
              value={board}
              onChange={(e) => setBoard(e.target.value as ExamBoard)}
              options={EXAM_BOARDS.map((b) => ({ label: b, value: b }))}
              error={fieldErrors.board}
              disabled={saving}
            />

            <Select
              label="Qualification"
              value={qualification}
              onChange={(e) => setQualification(e.target.value as Qualification)}
              options={QUALIFICATIONS.map((q) => ({ label: q, value: q }))}
              error={fieldErrors.qualification}
              disabled={saving}
            />

            <Select
              label="Timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              options={timezoneOptions}
              error={fieldErrors.timezone}
              disabled={saving}
            />

            <Input
              label="Daily revision goal (minutes)"
              type="number"
              min={10}
              max={600}
              value={dailyGoalMinutes}
              onChange={(e) => setDailyGoalMinutes(e.target.value)}
              error={fieldErrors.dailyGoalMinutes}
              disabled={saving}
              helperText="Between 10 and 600 minutes per day."
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[var(--pp-border)] pt-4">
            <Button
              type="submit"
              variant="primary"
              loading={saving}
              leftIcon={<Save className="h-4 w-4" />}
            >
              Save preferences
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export function ProfileView() {
  const { navigate } = useRouter();
  const {
    user,
    profile,
    profileLoading,
    profileError,
    dbConnected,
    saveProfile,
    reloadProfile,
    signOut,
  } = useAuth();

  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const handleSignOut = async () => {
    setSignOutError(null);
    setSigningOut(true);
    try {
      await signOut();
      navigate('/auth');
    } catch (error) {
      setSignOutError(formatAuthError(error));
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Profile"
        description="Manage your authenticated student session and non-sensitive preparation preferences."
        breadcrumbs={[{ label: 'Account', onClick: () => navigate('/') }, { label: 'Profile' }]}
        actions={
          <Button
            variant="secondary"
            size="sm"
            loading={signingOut}
            leftIcon={<LogOut className="h-4 w-4" />}
            onClick={handleSignOut}
          >
            Sign out
          </Button>
        }
      />

      <div className="space-y-6">
        {dbConnected === false && (
          <Alert
            variant="warning"
            title="Cloud Firestore appears offline"
            description="Your device could not reach Firestore. Check your internet connection before saving changes."
          />
        )}

        {signOutError && (
          <Alert variant="danger" title="Sign out failed" description={signOutError} />
        )}

        {profileError && (
          <Alert
            variant="danger"
            title="Could not load profile"
            description={profileError}
            action={
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() => void reloadProfile()}
              >
                Retry
              </Button>
            }
          />
        )}

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Authenticated Identity</CardTitle>
              <CardDescription>
                Account authentication is managed by Firebase Auth. Your UID is used to enforce
                owner-only Firestore security rules.
              </CardDescription>
            </div>
            <Badge variant={user?.emailVerified ? 'success' : 'warning'}>
              {user?.emailVerified ? 'Verified' : 'Unverified email'}
            </Badge>
          </CardHeader>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] text-[var(--pp-accent)]">
                <User className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-medium text-[var(--pp-text-primary)]">
                  {profile?.displayName || user?.displayName || 'Student'}
                </p>
                <p className="text-xs text-[var(--pp-text-secondary)]">
                  {user?.email ?? 'No email on record'}
                </p>
              </div>
            </div>

            <p className="font-mono text-xs text-[var(--pp-text-muted)]">UID: {user?.uid ?? '—'}</p>
          </div>
        </Card>

        {profileLoading && !profile ? (
          <SkeletonCard />
        ) : profile ? (
          <ProfilePreferencesForm key={profile.updatedAt} profile={profile} onSave={saveProfile} />
        ) : null}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card>
            <div className="flex items-center gap-3">
              <Database className="h-4 w-4 text-[var(--pp-accent)]" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-[var(--pp-text-muted)] uppercase">
                  Firestore Connection
                </p>
                <p className="mt-0.5 text-sm font-medium text-[var(--pp-text-primary)]">
                  {dbConnected === null
                    ? 'Checking connection...'
                    : dbConnected
                      ? 'Connected'
                      : 'Offline'}
                </p>
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-4 w-4 text-[var(--pp-success)]" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-[var(--pp-text-muted)] uppercase">
                  Access Control
                </p>
                <p className="mt-0.5 text-sm font-medium text-[var(--pp-text-primary)]">
                  Firestore rules restrict reads & writes to your UID
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
