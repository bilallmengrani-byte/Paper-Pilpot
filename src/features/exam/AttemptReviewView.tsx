import { useState } from 'react';
import {
  ATTEMPT_STATUS_LABELS,
  computeScorePercentage,
  formatDurationClock,
  MAX_SCORE_TOTAL_MARKS,
  STUDENT_SCORE_DISCLAIMER,
  type AnswerDraft,
} from '@paperpilot/shared';
import { ArrowLeft, CheckCircle2, ClipboardCheck, Clock, Flag, Lock } from 'lucide-react';
import { Alert, Badge, Button, Card, Input, Textarea } from '../../components/ui';
import {
  recordManualScore,
  type ExamAttemptRecord,
  type ExamScoreRecord,
} from '../../lib/examRepository';
import { formatAppError } from '../../lib/firebase';

export interface AttemptReviewViewProps {
  userId: string;
  attempt: ExamAttemptRecord;
  answers: AnswerDraft[];
  initialScore: ExamScoreRecord | null;
  onBack: () => void;
  onScoreSaved: (score: ExamScoreRecord) => void;
}

function formatReadableDate(iso: string | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AttemptReviewView({
  userId,
  attempt,
  answers,
  initialScore,
  onBack,
  onScoreSaved,
}: AttemptReviewViewProps) {
  const [score, setScore] = useState<ExamScoreRecord | null>(initialScore);
  const [editingScore, setEditingScore] = useState<boolean>(
    !initialScore && attempt.status === 'submitted',
  );
  const [awardedInput, setAwardedInput] = useState<string>(
    initialScore ? String(initialScore.awardedMarks) : '',
  );
  const [totalInput, setTotalInput] = useState<string>(
    initialScore ? String(initialScore.totalMarks) : '',
  );
  const [gradeNote, setGradeNote] = useState<string>(initialScore?.gradeNote ?? '');
  const [notes, setNotes] = useState<string>(initialScore?.notes ?? '');
  const [savingScore, setSavingScore] = useState(false);
  const [scoreError, setScoreError] = useState<string | null>(null);
  const [scoreSuccess, setScoreSuccess] = useState<string | null>(null);

  const isSubmitted = attempt.status === 'submitted';

  const handleSaveScore = async (e: React.FormEvent) => {
    e.preventDefault();
    setScoreError(null);
    setScoreSuccess(null);

    const awardedMarks = Number(awardedInput);
    const totalMarks = Number(totalInput);

    if (!Number.isFinite(awardedMarks) || !Number.isFinite(totalMarks)) {
      setScoreError('Enter valid numeric values for both marks awarded and total marks.');
      return;
    }
    if (totalMarks < 1 || totalMarks > MAX_SCORE_TOTAL_MARKS) {
      setScoreError(`Total marks must be between 1 and ${MAX_SCORE_TOTAL_MARKS}.`);
      return;
    }
    if (awardedMarks < 0 || awardedMarks > totalMarks) {
      setScoreError('Marks awarded must be between 0 and total marks.');
      return;
    }

    setSavingScore(true);
    try {
      const saved = await recordManualScore(
        userId,
        attempt.id,
        attempt.status,
        {
          awardedMarks,
          totalMarks,
          gradeNote: gradeNote.trim() || undefined,
          notes: notes.trim() || undefined,
          markingMethod: 'manual_student',
          isStudentEntered: true,
        },
        Boolean(score),
      );
      setScore(saved);
      setEditingScore(false);
      setScoreSuccess('Student-entered score saved.');
      onScoreSaved(saved);
    } catch (err) {
      setScoreError(formatAppError(err));
    } finally {
      setSavingScore(false);
    }
  };

  const livePreviewPercentage = (() => {
    const a = Number(awardedInput);
    const t = Number(totalInput);
    if (!Number.isFinite(a) || !Number.isFinite(t) || t <= 0 || a < 0 || a > t) {
      return null;
    }
    return computeScorePercentage(a, t);
  })();

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <Button type="button" variant="ghost" size="sm" onClick={onBack} className="-ml-2">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Attempt History
          </Button>
          <h1 className="text-xl font-semibold text-[var(--pp-text-primary)]">
            {attempt.paperTitle ?? attempt.subjectCode}
          </h1>
          <p className="text-xs text-[var(--pp-text-secondary)]">
            {[attempt.qualification, attempt.subjectCode, attempt.paperCode]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant={isSubmitted ? 'success' : 'neutral'}>
            {ATTEMPT_STATUS_LABELS[attempt.status]}
          </Badge>
          <span className="inline-flex items-center gap-1 rounded-[var(--pp-radius-sm)] border border-[var(--pp-border)] bg-[var(--pp-surface)] px-2.5 py-1 text-xs text-[var(--pp-text-secondary)]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Read-only record
          </span>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-[var(--pp-text-muted)]">Elapsed time</p>
          <p className="mt-1 flex items-center gap-1.5 font-mono text-lg font-semibold text-[var(--pp-text-primary)] tabular-nums">
            <Clock className="h-4 w-4 text-[var(--pp-accent)]" aria-hidden="true" />
            {formatDurationClock(attempt.elapsedSeconds)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--pp-text-muted)]">Sections answered</p>
          <p className="mt-1 text-lg font-semibold text-[var(--pp-text-primary)] tabular-nums">
            {attempt.answeredCount} / {attempt.questionCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--pp-text-muted)]">Flagged items</p>
          <p className="mt-1 text-lg font-semibold text-[var(--pp-text-primary)] tabular-nums">
            {attempt.flaggedCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--pp-text-muted)]">
            {isSubmitted ? 'Submitted at' : 'Abandoned at'}
          </p>
          <p className="mt-1 text-xs font-medium text-[var(--pp-text-primary)]">
            {formatReadableDate(isSubmitted ? attempt.submittedAt : attempt.abandonedAt)}
          </p>
        </Card>
      </div>

      {/* Manual Score Entry Card */}
      {isSubmitted ? (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-[var(--pp-accent)]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[var(--pp-text-primary)]">
                  Manual Score Entry
                </h2>
              </div>
              <p className="text-xs text-[var(--pp-text-secondary)]">{STUDENT_SCORE_DISCLAIMER}</p>
            </div>
            {score && !editingScore && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setAwardedInput(String(score.awardedMarks));
                  setTotalInput(String(score.totalMarks));
                  setGradeNote(score.gradeNote ?? '');
                  setNotes(score.notes ?? '');
                  setEditingScore(true);
                  setScoreSuccess(null);
                }}
              >
                Edit Score
              </Button>
            )}
          </div>

          {scoreError && <Alert variant="danger" title="Invalid score" description={scoreError} />}
          {scoreSuccess && <Alert variant="success" title="Saved" description={scoreSuccess} />}

          {score && !editingScore ? (
            <div className="grid gap-4 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-bg)] p-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-[var(--pp-text-muted)]">Marks (student-entered)</p>
                <p className="mt-0.5 text-2xl font-semibold text-[var(--pp-text-primary)] tabular-nums">
                  {score.awardedMarks} / {score.totalMarks}
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--pp-text-muted)]">Percentage</p>
                <p className="mt-0.5 text-2xl font-semibold text-[var(--pp-accent)] tabular-nums">
                  {score.percentage}%
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--pp-text-muted)]">Grade note / recorded</p>
                <p className="mt-0.5 text-sm font-medium text-[var(--pp-text-primary)]">
                  {score.gradeNote || 'None recorded'}
                </p>
                <p className="text-[11px] text-[var(--pp-text-muted)]">
                  {formatReadableDate(score.updatedAt)}
                </p>
              </div>
              {score.notes && (
                <div className="border-t border-[var(--pp-border)] pt-3 text-xs text-[var(--pp-text-secondary)] sm:col-span-3">
                  <span className="font-medium text-[var(--pp-text-primary)]">Reflection: </span>
                  {score.notes}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSaveScore} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  label="Marks awarded"
                  type="number"
                  step="0.5"
                  min={0}
                  max={MAX_SCORE_TOTAL_MARKS}
                  required
                  value={awardedInput}
                  onChange={(e) => setAwardedInput(e.target.value)}
                  placeholder="e.g. 64"
                />
                <Input
                  label="Total marks"
                  type="number"
                  step="1"
                  min={1}
                  max={MAX_SCORE_TOTAL_MARKS}
                  required
                  value={totalInput}
                  onChange={(e) => setTotalInput(e.target.value)}
                  placeholder="e.g. 80"
                />
                <Input
                  label="Personal grade note (optional)"
                  value={gradeNote}
                  onChange={(e) => setGradeNote(e.target.value)}
                  maxLength={32}
                  placeholder="e.g. A estimate"
                />
              </div>
              <Textarea
                label="Self-marking notes (optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                maxLength={1000}
                placeholder="Note marks lost or areas to revise after comparing against the mark scheme."
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[var(--pp-text-muted)]">
                  {livePreviewPercentage !== null
                    ? `Calculated percentage: ${livePreviewPercentage}% (student-entered)`
                    : 'Check your paper against the official mark scheme before entering marks.'}
                </span>
                <div className="flex items-center gap-2">
                  {score && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingScore(false)}
                    >
                      Cancel
                    </Button>
                  )}
                  <Button type="submit" size="sm" loading={savingScore}>
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Save Student-Entered Score
                  </Button>
                </div>
              </div>
            </form>
          )}
        </Card>
      ) : (
        <Alert
          variant="info"
          title="Attempt abandoned"
          description="Abandoned attempts are locked as read-only records and cannot be scored or resumed."
        />
      )}

      {/* Saved Answers Review */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--pp-text-primary)]">
          Saved Responses & Notes
        </h2>

        {answers.length === 0 ? (
          <Card className="p-6 text-center text-xs text-[var(--pp-text-muted)]">
            No answer sections were recorded for this attempt.
          </Card>
        ) : (
          <div className="space-y-3">
            {answers.map((ans) => (
              <Card key={ans.id} className="space-y-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pp-border)] pb-2">
                  <h3 className="text-sm font-semibold text-[var(--pp-text-primary)]">
                    {ans.questionReference}
                  </h3>
                  {ans.flaggedForReview && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-500">
                      <Flag className="h-3 w-3" aria-hidden="true" />
                      Flagged during attempt
                    </span>
                  )}
                </div>
                {ans.content.trim().length > 0 ? (
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--pp-text-secondary)]">
                    {ans.content}
                  </p>
                ) : (
                  <p className="text-xs italic text-[var(--pp-text-muted)]">No response entered.</p>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
