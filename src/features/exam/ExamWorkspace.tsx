import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildAnswerDocId,
  clampElapsedSeconds,
  computeAnswerStats,
  computeRemainingSeconds,
  formatDurationClock,
  MAX_ANSWER_CONTENT_LENGTH,
  MAX_CUSTOM_QUESTION_REFS,
  normaliseQuestionReference,
  type AnswerDraft,
  type AttemptStatus,
} from '@paperpilot/shared';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudOff,
  FileText,
  Flag,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Save,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import { PdfCanvasPane } from '../../components/papers/PdfCanvasPane';
import { Alert, Button, Dialog, Input } from '../../components/ui';
import { saveExamDraftLocally } from '../../lib/examAutosave';
import { syncAttemptProgress, type ExamAttemptRecord } from '../../lib/examRepository';
import { formatAppError } from '../../lib/firebase';

export type SaveStatusKind = 'saved' | 'saving' | 'offline_pending' | 'error';

export interface ExamWorkspaceProps {
  userId: string;
  attempt: ExamAttemptRecord;
  initialAnswers: AnswerDraft[];
  initialRemoteAnswerIds: ReadonlySet<string>;
  documentPdfUrl: string | null;
  documentExternalUrl: string | null;
  documentCanEmbed: boolean;
  documentSourceLabel?: string;
  onExitToHistory: () => void;
  onAttemptFinished: (nextStatus: 'submitted' | 'abandoned') => void;
}

const AUTOSAVE_DEBOUNCE_MS = 1600;
const TIMER_CHECKPOINT_INTERVAL_SECONDS = 30;

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
}

export function ExamWorkspace({
  userId,
  attempt,
  initialAnswers,
  initialRemoteAnswerIds,
  documentPdfUrl,
  documentExternalUrl,
  documentCanEmbed,
  documentSourceLabel,
  onExitToHistory,
  onAttemptFinished,
}: ExamWorkspaceProps) {
  const [answers, setAnswers] = useState<AnswerDraft[]>(initialAnswers);
  const [activeAnswerId, setActiveAnswerId] = useState<string>(initialAnswers[0]?.id ?? '');
  const [status, setStatus] = useState<AttemptStatus>(attempt.status);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(attempt.elapsedSeconds);
  const [saveStatus, setSaveStatus] = useState<SaveStatusKind>(
    initialAnswers.some((a) => a.dirty) ? 'offline_pending' : 'saved',
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(attempt.updatedAt);
  const [mobilePane, setMobilePane] = useState<'document' | 'answers'>('answers');

  // Add custom question reference UI
  const [addingRefOpen, setAddingRefOpen] = useState(false);
  const [newRefLabel, setNewRefLabel] = useState('');
  const [newRefError, setNewRefError] = useState<string | null>(null);

  // Confirm dialogs
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [abandonConfirmOpen, setAbandonConfirmOpen] = useState(false);
  const [transitioning, setTransitioning] = useState(false);

  const [hasPendingDeletes, setHasPendingDeletes] = useState(false);

  // Refs for stable callbacks and intervals without re-subscribing
  const answersRef = useRef<AnswerDraft[]>(answers);
  const elapsedRef = useRef<number>(elapsedSeconds);
  const statusRef = useRef<AttemptStatus>(status);
  const remoteIdsRef = useRef<Set<string>>(new Set(initialRemoteAnswerIds));
  const deletedIdsRef = useRef<Set<string>>(new Set());
  const inFlightSyncRef = useRef<boolean>(false);
  const lastCheckpointElapsedRef = useRef<number>(attempt.elapsedSeconds);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    answersRef.current = answers;
    elapsedRef.current = elapsedSeconds;
    statusRef.current = status;
  }, [answers, elapsedSeconds, status]);

  const activeIndex = useMemo(() => {
    const idx = answers.findIndex((a) => a.id === activeAnswerId);
    return idx >= 0 ? idx : 0;
  }, [answers, activeAnswerId]);

  const activeAnswer = answers[activeIndex] ?? answers[0] ?? null;
  const stats = useMemo(() => computeAnswerStats(answers), [answers]);
  const remainingSeconds = useMemo(
    () => computeRemainingSeconds(attempt.targetDurationSeconds, elapsedSeconds),
    [attempt.targetDurationSeconds, elapsedSeconds],
  );
  const hasUnsavedChanges = useMemo(
    () => answers.some((a) => a.dirty) || hasPendingDeletes,
    [answers, hasPendingDeletes],
  );

  const persistLocalDraft = useCallback(
    (nextAnswers: AnswerDraft[], nextElapsed: number, pendingSync: boolean, syncedAt?: string) => {
      saveExamDraftLocally({
        attemptId: attempt.id,
        userId,
        elapsedSeconds: nextElapsed,
        activeAnswerId,
        answers: nextAnswers,
        pendingSync,
        lastSavedLocalAt: new Date().toISOString(),
        lastSyncedRemoteAt: syncedAt ?? lastSyncedAt ?? undefined,
      });
    },
    [activeAnswerId, attempt.id, lastSyncedAt, userId],
  );

  const flushToRemote = useCallback(
    async (options?: { nextStatus?: AttemptStatus; force?: boolean }): Promise<boolean> => {
      const nextStatus = options?.nextStatus ?? statusRef.current;
      const isTransition = nextStatus !== statusRef.current;

      if (inFlightSyncRef.current && !isTransition) {
        return false;
      }

      const currentAnswers = answersRef.current;
      const hasDirty =
        currentAnswers.some((a) => a.dirty) ||
        deletedIdsRef.current.size > 0 ||
        Math.abs(elapsedRef.current - lastCheckpointElapsedRef.current) >= 5;

      if (!options?.force && !isTransition && !hasDirty) {
        return true;
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setSaveStatus('offline_pending');
        setSaveError(
          'You appear offline. Your latest changes are stored locally and will sync when reconnected.',
        );
        persistLocalDraft(currentAnswers, elapsedRef.current, true);
        return false;
      }

      inFlightSyncRef.current = true;
      setSaveStatus('saving');
      setSaveError(null);

      const snapshotToFlush = currentAnswers;
      const deletedSnapshot = Array.from(deletedIdsRef.current);

      try {
        const result = await syncAttemptProgress({
          ownerUid: userId,
          attemptId: attempt.id,
          currentStatus: statusRef.current,
          nextStatus,
          elapsedSeconds: elapsedRef.current,
          allAnswers: snapshotToFlush,
          existingRemoteAnswerIds: remoteIdsRef.current,
          deletedAnswerIds: deletedSnapshot,
        });

        remoteIdsRef.current = result.persistedAnswerIds;
        for (const delId of deletedSnapshot) {
          deletedIdsRef.current.delete(delId);
        }
        setHasPendingDeletes(deletedIdsRef.current.size > 0);
        lastCheckpointElapsedRef.current = elapsedRef.current;
        setStatus(nextStatus);
        setLastSyncedAt(result.updatedAt);

        // Mark flushed snapshot entries clean only if the user hasn't typed newer text during the write
        setAnswers((prev) => {
          const next = prev.map((item) => {
            const flushed = snapshotToFlush.find((f) => f.id === item.id);
            if (!flushed) return item;
            if (item.localUpdatedAt === flushed.localUpdatedAt) {
              return { ...item, dirty: false };
            }
            return item;
          });
          const stillDirty = next.some((a) => a.dirty) || deletedIdsRef.current.size > 0;
          if (nextStatus === 'in_progress' || nextStatus === 'paused') {
            persistLocalDraft(next, elapsedRef.current, stillDirty, result.updatedAt);
            setSaveStatus(stillDirty ? 'offline_pending' : 'saved');
          }
          return next;
        });

        return true;
      } catch (err) {
        const msg = formatAppError(err);
        const likelyNetwork =
          msg.toLowerCase().includes('offline') ||
          msg.toLowerCase().includes('network') ||
          msg.toLowerCase().includes('unavailable');
        setSaveStatus(likelyNetwork ? 'offline_pending' : 'error');
        setSaveError(msg);
        persistLocalDraft(answersRef.current, elapsedRef.current, true);
        return false;
      } finally {
        inFlightSyncRef.current = false;
      }
    },
    [attempt.id, persistLocalDraft, userId],
  );

  const scheduleAutosave = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      void flushToRemote();
    }, AUTOSAVE_DEBOUNCE_MS);
  }, [flushToRemote]);

  // Clean up debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // Active 1-second timer tick + periodic 30-second remote checkpoint
  useEffect(() => {
    if (status !== 'in_progress') return undefined;
    const intervalId = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = clampElapsedSeconds(prev + 1);
        elapsedRef.current = next;
        if (next - lastCheckpointElapsedRef.current >= TIMER_CHECKPOINT_INTERVAL_SECONDS) {
          persistLocalDraft(
            answersRef.current,
            next,
            answersRef.current.some((a) => a.dirty),
          );
          void flushToRemote();
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [flushToRemote, persistLocalDraft, status]);

  // Retry pending sync automatically when browser reconnects
  useEffect(() => {
    const handleOnline = () => {
      if (answersRef.current.some((a) => a.dirty) || deletedIdsRef.current.size > 0) {
        void flushToRemote({ force: true });
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [flushToRemote]);

  // Flush draft locally on visibility hide and warn on unload if unsaved remote changes exist
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      persistLocalDraft(answersRef.current, elapsedRef.current, true);
      if (answersRef.current.some((a) => a.dirty) || deletedIdsRef.current.size > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        persistLocalDraft(
          answersRef.current,
          elapsedRef.current,
          answersRef.current.some((a) => a.dirty),
        );
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [persistLocalDraft]);

  const updateActiveAnswer = useCallback(
    (patch: Partial<Pick<AnswerDraft, 'content' | 'flaggedForReview'>>) => {
      if (!activeAnswer) return;
      const nowIso = new Date().toISOString();
      setAnswers((prev) => {
        const next = prev.map((item) =>
          item.id === activeAnswer.id
            ? { ...item, ...patch, localUpdatedAt: nowIso, dirty: true }
            : item,
        );
        persistLocalDraft(next, elapsedRef.current, true);
        return next;
      });
      setSaveStatus('saving');
      scheduleAutosave();
    },
    [activeAnswer, persistLocalDraft, scheduleAutosave],
  );

  const navigateToIndex = useCallback(
    (nextIdx: number) => {
      const clamped = Math.min(Math.max(0, nextIdx), answers.length - 1);
      const target = answers[clamped];
      if (!target || target.id === activeAnswerId) return;
      setActiveAnswerId(target.id);
      if (answersRef.current.some((a) => a.dirty)) {
        void flushToRemote();
      }
    },
    [activeAnswerId, answers, flushToRemote],
  );

  // Accessible keyboard shortcuts (never interfere with typing in form controls)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (!e.altKey) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigateToIndex(activeIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateToIndex(activeIndex - 1);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        if (activeAnswer) {
          updateActiveAnswer({ flaggedForReview: !activeAnswer.flaggedForReview });
        }
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        void flushToRemote({ force: true });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeAnswer, activeIndex, flushToRemote, navigateToIndex, updateActiveAnswer]);

  const handleTogglePause = async () => {
    const targetStatus: AttemptStatus = status === 'paused' ? 'in_progress' : 'paused';
    setTransitioning(true);
    await flushToRemote({ nextStatus: targetStatus, force: true });
    setTransitioning(false);
  };

  const handleAddQuestionRef = (e: React.FormEvent) => {
    e.preventDefault();
    setNewRefError(null);
    const cleaned = normaliseQuestionReference(newRefLabel);
    if (!cleaned) {
      setNewRefError('Enter a label such as Q1, Q2(b), or Section A.');
      return;
    }
    if (answers.length >= MAX_CUSTOM_QUESTION_REFS) {
      setNewRefError(`You can add up to ${MAX_CUSTOM_QUESTION_REFS} reference sections.`);
      return;
    }
    const candidateId = buildAnswerDocId(attempt.id, cleaned);
    if (
      answers.some(
        (a) => a.id === candidateId || a.questionReference.toLowerCase() === cleaned.toLowerCase(),
      )
    ) {
      setNewRefError('A section with this label already exists in this attempt.');
      return;
    }

    const newDraft: AnswerDraft = {
      id: candidateId,
      questionReference: cleaned,
      displayOrder: answers.length,
      answerType: 'structured_response',
      content: '',
      flaggedForReview: false,
      localUpdatedAt: new Date().toISOString(),
      dirty: true,
    };

    const next = [...answers, newDraft];
    setAnswers(next);
    setActiveAnswerId(newDraft.id);
    setNewRefLabel('');
    setAddingRefOpen(false);
    persistLocalDraft(next, elapsedRef.current, true);
    scheduleAutosave();
  };

  const handleRemoveQuestionRef = (targetId: string) => {
    if (answers.length <= 1) return;
    const filtered = answers
      .filter((a) => a.id !== targetId)
      .map((a, idx) => ({ ...a, displayOrder: idx, dirty: a.dirty || a.displayOrder !== idx }));
    deletedIdsRef.current.add(targetId);
    setHasPendingDeletes(true);
    setAnswers(filtered);
    if (activeAnswerId === targetId) {
      setActiveAnswerId(filtered[0]?.id ?? '');
    }
    persistLocalDraft(filtered, elapsedRef.current, true);
    scheduleAutosave();
  };

  const handleConfirmSubmit = async () => {
    setTransitioning(true);
    const ok = await flushToRemote({ nextStatus: 'submitted', force: true });
    setTransitioning(false);
    if (ok) {
      setSubmitConfirmOpen(false);
      onAttemptFinished('submitted');
    }
  };

  const handleConfirmAbandon = async () => {
    setTransitioning(true);
    const ok = await flushToRemote({ nextStatus: 'abandoned', force: true });
    setTransitioning(false);
    if (ok) {
      setAbandonConfirmOpen(false);
      onAttemptFinished('abandoned');
    }
  };

  const handleExit = async () => {
    if (hasUnsavedChanges) {
      await flushToRemote({ force: true });
    }
    onExitToHistory();
  };

  const timerDisplay =
    remainingSeconds !== null
      ? formatDurationClock(remainingSeconds)
      : formatDurationClock(elapsedSeconds);
  const timerLow = remainingSeconds !== null && remainingSeconds > 0 && remainingSeconds <= 300;
  const timerExpired = remainingSeconds === 0 && attempt.targetDurationSeconds !== undefined;

  return (
    <div className="space-y-4">
      {/* Top Workspace Control Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void handleExit()}
            aria-label="Save and exit to attempt history"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Exit</span>
          </Button>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-[var(--pp-text-primary)]">
              {attempt.paperTitle ?? attempt.subjectCode}
            </h1>
            <p className="truncate text-xs text-[var(--pp-text-muted)]">
              {[
                attempt.qualification,
                attempt.subjectCode,
                attempt.paperCode,
                status === 'paused' ? 'Paused' : undefined,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Save Status */}
          <div
            className="flex items-center gap-1.5 rounded-[var(--pp-radius-sm)] border border-[var(--pp-border)] bg-[var(--pp-bg)] px-2.5 py-1 text-xs"
            role="status"
            aria-live="polite"
          >
            {saveStatus === 'saved' && (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                <span className="text-[var(--pp-text-secondary)]">Saved</span>
              </>
            )}
            {saveStatus === 'saving' && (
              <>
                <RefreshCw
                  className="h-3.5 w-3.5 animate-spin text-[var(--pp-accent)]"
                  aria-hidden="true"
                />
                <span className="text-[var(--pp-text-secondary)]">Saving…</span>
              </>
            )}
            {saveStatus === 'offline_pending' && (
              <>
                <CloudOff className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                <span className="text-amber-500">Saved locally</span>
              </>
            )}
            {saveStatus === 'error' && (
              <>
                <XCircle className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
                <span className="text-rose-500">Sync failed</span>
              </>
            )}
          </div>

          {(saveStatus === 'offline_pending' || saveStatus === 'error') && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void flushToRemote({ force: true })}
            >
              Retry
            </Button>
          )}

          {/* Visible Timer */}
          <div
            className={[
              'flex items-center gap-1.5 rounded-[var(--pp-radius-sm)] border px-2.5 py-1 font-mono text-xs font-medium tabular-nums',
              timerExpired
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                : timerLow
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-500'
                  : 'border-[var(--pp-border)] bg-[var(--pp-bg)] text-[var(--pp-text-primary)]',
            ].join(' ')}
            aria-label={remainingSeconds !== null ? 'Time remaining' : 'Elapsed time'}
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{timerDisplay}</span>
            {remainingSeconds !== null && (
              <span className="text-[10px] font-sans font-normal opacity-80">left</span>
            )}
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={transitioning}
            onClick={() => void handleTogglePause()}
          >
            {status === 'paused' ? (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Resume
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                Pause
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void flushToRemote({ force: true })}
            title="Save now (Alt+S)"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Save</span>
          </Button>

          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={transitioning}
            onClick={() => setSubmitConfirmOpen(true)}
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Submit
          </Button>
        </div>
      </header>

      {saveError && (
        <Alert
          variant={saveStatus === 'offline_pending' ? 'warning' : 'danger'}
          title={saveStatus === 'offline_pending' ? 'Working offline' : 'Autosave sync issue'}
          description={saveError}
        />
      )}

      {timerExpired && (
        <Alert
          variant="warning"
          title="Target time reached"
          description="Your target duration has elapsed. You can keep reviewing your notes or submit whenever you are ready."
        />
      )}

      {attempt.instructionsNote && (
        <div className="rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface)] px-4 py-2 text-xs text-[var(--pp-text-secondary)]">
          <span className="font-medium text-[var(--pp-text-primary)]">Attempt note: </span>
          {attempt.instructionsNote}
        </div>
      )}

      {/* Mobile Pane Toggle */}
      <div className="grid grid-cols-2 gap-2 lg:hidden">
        <Button
          type="button"
          variant={mobilePane === 'document' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setMobilePane('document')}
        >
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          Paper
        </Button>
        <Button
          type="button"
          variant={mobilePane === 'answers' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setMobilePane('answers')}
        >
          Answers ({stats.answeredCount}/{stats.questionCount})
        </Button>
      </div>

      {/* Main Split Workspace */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left: Paper / PDF / External Source */}
        <section
          aria-label="Exam paper area"
          className={[
            'lg:col-span-6 lg:min-h-[68vh]',
            mobilePane === 'document' ? 'block' : 'hidden lg:block',
          ].join(' ')}
        >
          <PdfCanvasPane
            documentKey={attempt.paperId}
            title={attempt.paperTitle ?? attempt.subjectCode}
            pdfUrl={documentPdfUrl}
            externalUrl={documentExternalUrl}
            canEmbed={documentCanEmbed}
            sourceLabel={documentSourceLabel}
            emptyReason={
              attempt.storageKind === 'student_file' && !documentPdfUrl
                ? 'This student-owned PDF is stored on the device where it was originally added. Open it there to view inline, or continue typing your answer notes here.'
                : undefined
            }
          />
        </section>

        {/* Right: Answer & Question Reference Workspace */}
        <section
          aria-label="Answer workspace"
          className={[
            'flex flex-col gap-3 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface)] p-4 lg:col-span-6 lg:min-h-[68vh]',
            mobilePane === 'answers' ? 'flex' : 'hidden lg:flex',
          ].join(' ')}
        >
          {/* Section / Question Reference Bar */}
          <div className="space-y-2 border-b border-[var(--pp-border)] pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--pp-text-muted)]">
                Answer sections ({stats.answeredCount}/{stats.questionCount} filled
                {stats.flaggedCount > 0 ? ` · ${stats.flaggedCount} flagged` : ''})
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setAddingRefOpen((v) => !v);
                  setNewRefError(null);
                }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Q ref
              </Button>
            </div>

            {addingRefOpen && (
              <form onSubmit={handleAddQuestionRef} className="flex flex-wrap items-start gap-2">
                <div className="min-w-[180px] flex-1">
                  <Input
                    label="Question / section label"
                    value={newRefLabel}
                    onChange={(e) => setNewRefLabel(e.target.value)}
                    placeholder="e.g. Q1, Q2(a), Section B"
                    maxLength={64}
                    error={newRefError ?? undefined}
                  />
                </div>
                <div className="flex items-center gap-1.5 pt-6">
                  <Button type="submit" size="sm">
                    Add
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setAddingRefOpen(false);
                      setNewRefLabel('');
                      setNewRefError(null);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}

            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Answer sections">
              {answers.map((item, idx) => {
                const isActive = item.id === activeAnswer?.id;
                const hasContent = item.content.trim().length > 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => navigateToIndex(idx)}
                    className={[
                      'inline-flex items-center gap-1.5 rounded-[var(--pp-radius-sm)] border px-2.5 py-1 text-xs font-medium transition-colors',
                      isActive
                        ? 'border-[var(--pp-accent)] bg-[var(--pp-accent)] text-white'
                        : hasContent
                          ? 'border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] text-[var(--pp-text-primary)] hover:border-[var(--pp-accent)]'
                          : 'border-[var(--pp-border)] bg-[var(--pp-bg)] text-[var(--pp-text-secondary)] hover:text-[var(--pp-text-primary)]',
                    ].join(' ')}
                  >
                    <span>{item.questionReference}</span>
                    {item.flaggedForReview && (
                      <Flag
                        className={['h-3 w-3', isActive ? 'text-white' : 'text-amber-500'].join(
                          ' ',
                        )}
                        aria-label="Flagged for review"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Answer Editor */}
          {activeAnswer && (
            <div className="flex flex-1 flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--pp-text-primary)]">
                    {activeAnswer.questionReference}
                  </h3>
                  <p className="text-[11px] text-[var(--pp-text-muted)]">
                    {activeAnswer.content.length.toLocaleString()} /{' '}
                    {MAX_ANSWER_CONTENT_LENGTH.toLocaleString()} characters
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant={activeAnswer.flaggedForReview ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() =>
                      updateActiveAnswer({ flaggedForReview: !activeAnswer.flaggedForReview })
                    }
                    title="Toggle review flag (Alt+F)"
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    {activeAnswer.flaggedForReview ? 'Flagged' : 'Flag for review'}
                  </Button>
                  {answers.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveQuestionRef(activeAnswer.id)}
                      aria-label={`Remove ${activeAnswer.questionReference}`}
                      title="Remove this section"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              </div>

              <textarea
                aria-label={`Answer notes for ${activeAnswer.questionReference}`}
                value={activeAnswer.content}
                onChange={(e) => {
                  const nextValue = e.target.value.slice(0, MAX_ANSWER_CONTENT_LENGTH);
                  updateActiveAnswer({ content: nextValue });
                }}
                onBlur={() => {
                  if (answersRef.current.some((a) => a.dirty)) {
                    void flushToRemote();
                  }
                }}
                placeholder="Type your answers, calculations, or paper notes here. Changes autosave locally and sync to your account."
                className="min-h-[280px] flex-1 resize-y rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-bg)] p-3.5 text-sm leading-relaxed text-[var(--pp-text-primary)] placeholder:text-[var(--pp-text-muted)] focus:border-[var(--pp-accent)] focus:outline-none"
              />

              {/* Footer Nav & Abandon Control */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pp-border)] pt-3">
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={activeIndex <= 0}
                    onClick={() => navigateToIndex(activeIndex - 1)}
                    title="Previous section (Alt+Left)"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={activeIndex >= answers.length - 1}
                    onClick={() => navigateToIndex(activeIndex + 1)}
                    title="Next section (Alt+Right)"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setAbandonConfirmOpen(true)}
                  className="text-[var(--pp-text-muted)] hover:text-rose-500"
                >
                  Abandon attempt
                </Button>
              </div>
              <p className="text-[11px] text-[var(--pp-text-muted)]">
                Shortcuts (outside text fields): Alt+Left / Alt+Right switch sections · Alt+F flag ·
                Alt+S save.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Submit Confirmation Modal */}
      <Dialog
        open={submitConfirmOpen}
        onClose={() => !transitioning && setSubmitConfirmOpen(false)}
        title="Submit exam attempt?"
        description="Submitting locks your answers and timer permanently so this attempt becomes a read-only record for review and self-scoring."
        maxWidthClass="max-w-md"
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={transitioning}
              onClick={() => setSubmitConfirmOpen(false)}
            >
              Keep working
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={transitioning}
              onClick={() => void handleConfirmSubmit()}
            >
              Submit Attempt
            </Button>
          </div>
        }
      >
        <dl className="grid grid-cols-2 gap-3 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-bg)] p-3 text-xs">
          <div>
            <dt className="text-[var(--pp-text-muted)]">Sections filled</dt>
            <dd className="mt-0.5 text-sm font-semibold text-[var(--pp-text-primary)] tabular-nums">
              {stats.answeredCount} / {stats.questionCount}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--pp-text-muted)]">Unanswered</dt>
            <dd className="mt-0.5 text-sm font-semibold text-[var(--pp-text-primary)] tabular-nums">
              {stats.questionCount - stats.answeredCount}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--pp-text-muted)]">Flagged for review</dt>
            <dd className="mt-0.5 text-sm font-semibold text-[var(--pp-text-primary)] tabular-nums">
              {stats.flaggedCount}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--pp-text-muted)]">Elapsed time</dt>
            <dd className="mt-0.5 font-mono text-sm font-semibold text-[var(--pp-text-primary)] tabular-nums">
              {formatDurationClock(elapsedSeconds)}
            </dd>
          </div>
        </dl>
      </Dialog>

      {/* Abandon Confirmation Modal */}
      <Dialog
        open={abandonConfirmOpen}
        onClose={() => !transitioning && setAbandonConfirmOpen(false)}
        title="Abandon this attempt?"
        description="Abandoning freezes your saved notes and marks this attempt as abandoned in your history. You cannot resume or score an abandoned attempt."
        maxWidthClass="max-w-md"
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={transitioning}
              onClick={() => setAbandonConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={transitioning}
              onClick={() => void handleConfirmAbandon()}
            >
              Abandon Attempt
            </Button>
          </div>
        }
      >
        <p className="text-xs text-[var(--pp-text-secondary)]">
          If you simply want to take a break and come back later, click <strong>Pause</strong>{' '}
          instead.
        </p>
      </Dialog>
    </div>
  );
}
