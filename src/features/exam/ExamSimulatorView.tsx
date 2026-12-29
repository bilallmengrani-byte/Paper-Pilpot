import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ATTEMPT_RESOURCE_SOURCE_LABELS,
  ATTEMPT_STATUS_LABELS,
  ATTEMPT_STATUSES,
  buildDefaultPaperNotesDraft,
  DEFAULT_REPOSITORY_FILTERS,
  formatDurationClock,
  isActiveAttemptStatus,
  mergeRemoteAndLocalAnswers,
  type AnswerDraft,
  type AttemptStatus,
  type CreateAttemptInput,
  type RepositoryResource,
} from '@paperpilot/shared';
import { BookOpen, Clock, CloudOff, Eye, Play, Plus, Timer, Trash2 } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Input,
  PageHeader,
  Select,
  Skeleton,
} from '../../components/ui';
import { useAuth } from '../../lib/auth';
import {
  consumePendingAttemptLaunch,
  listPendingSyncAttemptIds,
  loadExamDraftLocally,
  type PendingAttemptLaunchTarget,
} from '../../lib/examAutosave';
import {
  createExamAttempt,
  deleteExamAttempt,
  fetchAttemptDetail,
  fetchAttemptHistory,
  type ExamAttemptRecord,
  type ExamScoreRecord,
} from '../../lib/examRepository';
import { formatAppError } from '../../lib/firebase';
import { getStudentPdfBlob } from '../../lib/localFileStore';
import { useRepository } from '../../lib/repository';
import { queryRepositoryResourcesPage } from '../../lib/repositoryService';
import { useResources } from '../../lib/resources';
import { useRouter } from '../../lib/router';
import { AttemptReviewView } from './AttemptReviewView';
import { ExamWorkspace } from './ExamWorkspace';
import { StartAttemptDialog } from './StartAttemptDialog';

type SimulatorMode = 'history' | 'workspace' | 'review';

interface LoadedSessionState {
  attempt: ExamAttemptRecord;
  answers: AnswerDraft[];
  remoteAnswerIds: Set<string>;
  score: ExamScoreRecord | null;
  documentPdfUrl: string | null;
  documentExternalUrl: string | null;
  documentCanEmbed: boolean;
  documentSourceLabel?: string;
}

function getStatusBadgeVariant(
  status: AttemptStatus,
): 'accent' | 'warning' | 'success' | 'neutral' {
  switch (status) {
    case 'in_progress':
      return 'accent';
    case 'paused':
      return 'warning';
    case 'submitted':
      return 'success';
    case 'abandoned':
      return 'neutral';
  }
}

function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function ExamSimulatorView() {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const { resources: personalResources, localStoredResourceIds } = useResources();
  const { isAdmin } = useRepository();

  const [mode, setMode] = useState<SimulatorMode>('history');
  const [attempts, setAttempts] = useState<ExamAttemptRecord[]>([]);
  const [repositoryResources, setRepositoryResources] = useState<RepositoryResource[]>([]);
  const [pendingSyncIds, setPendingSyncIds] = useState<Set<string>>(new Set());
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AttemptStatus>('all');

  // Dialogs & active session (consume optional handoff from /papers or /repository lazily)
  const [initialLaunch] = useState<PendingAttemptLaunchTarget | null>(() =>
    consumePendingAttemptLaunch(),
  );
  const [startDialogOpen, setStartDialogOpen] = useState(() => Boolean(initialLaunch));
  const [preselectedTarget, setPreselectedTarget] = useState<PendingAttemptLaunchTarget | null>(
    () => initialLaunch,
  );
  const [openingAttemptId, setOpeningAttemptId] = useState<string | null>(null);
  const [session, setSession] = useState<LoadedSessionState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExamAttemptRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const localStoredIds = useMemo(() => new Set(localStoredResourceIds), [localStoredResourceIds]);

  // Revoke any object URL created for local PDFs when leaving workspace or replacing session
  useEffect(() => {
    const url = session?.documentPdfUrl;
    return () => {
      if (url && url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
    };
  }, [session?.documentPdfUrl]);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    setLoadingList(true);
    setListError(null);
    try {
      const records = await fetchAttemptHistory(user.uid);
      setAttempts(records);
      setPendingSyncIds(listPendingSyncAttemptIds(user.uid));
    } catch (err) {
      setListError(formatAppError(err));
    } finally {
      setLoadingList(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetchAttemptHistory(user.uid)
      .then((records) => {
        if (!active) return;
        setAttempts(records);
        setPendingSyncIds(listPendingSyncAttemptIds(user.uid));
        setListError(null);
        setLoadingList(false);
      })
      .catch((err) => {
        if (!active) return;
        setListError(formatAppError(err));
        setLoadingList(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  // Load Cambridge repository question papers for the Start Attempt picker and inline viewer resolution
  useEffect(() => {
    if (!user) return;
    let active = true;
    queryRepositoryResourcesPage({
      filters: {
        ...DEFAULT_REPOSITORY_FILTERS,
        resourceType: 'question_paper',
        pageSize: 25,
      },
      isAdmin,
    })
      .then((res) => {
        if (active) setRepositoryResources(res.items);
      })
      .catch(() => {
        // Non-blocking: students can still start attempts from their personal library
      });
    return () => {
      active = false;
    };
  }, [user, isAdmin]);

  const resolveDocumentSource = useCallback(
    async (
      ownerUid: string,
      attempt: ExamAttemptRecord,
    ): Promise<{
      pdfUrl: string | null;
      externalUrl: string | null;
      canEmbed: boolean;
      sourceLabel?: string;
    }> => {
      if (attempt.resourceSource === 'cambridge_repository') {
        const repoItem = repositoryResources.find((r) => r.id === attempt.paperId);
        if (!repoItem) {
          return {
            pdfUrl: null,
            externalUrl: null,
            canEmbed: false,
            sourceLabel: 'Cambridge Repository item',
          };
        }
        const canEmbed =
          repoItem.allowEmbed && repoItem.fileFormat === 'pdf' && Boolean(repoItem.sourceUrl);
        return {
          pdfUrl: canEmbed ? (repoItem.sourceUrl ?? null) : null,
          externalUrl: repoItem.sourceUrl ?? null,
          canEmbed,
          sourceLabel: `${repoItem.sourceName} · ${repoItem.componentCode}`,
        };
      }

      const personalItem = personalResources.find((r) => r.id === attempt.paperId);
      if (attempt.storageKind === 'student_file' || personalItem?.storageKind === 'student_file') {
        const blob = await getStudentPdfBlob(ownerUid, attempt.paperId);
        if (blob) {
          return {
            pdfUrl: URL.createObjectURL(blob),
            externalUrl: null,
            canEmbed: true,
            sourceLabel: personalItem?.fileName ?? 'Student-owned PDF (stored on this device)',
          };
        }
        return {
          pdfUrl: null,
          externalUrl: null,
          canEmbed: false,
          sourceLabel: 'Student-owned PDF (not found on this device)',
        };
      }

      return {
        pdfUrl: null,
        externalUrl: personalItem?.externalUrl ?? null,
        canEmbed: false,
        sourceLabel: personalItem ? 'Authorised external link' : 'Personal library resource',
      };
    },
    [repositoryResources, personalResources],
  );

  const handleStartAttempt = async (input: CreateAttemptInput) => {
    if (!user) return;
    const created = await createExamAttempt(user.uid, input);
    const docSource = await resolveDocumentSource(user.uid, created.attempt);

    setStartDialogOpen(false);
    setPreselectedTarget(null);
    setAttempts((prev) => [created.attempt, ...prev]);
    setSession({
      attempt: created.attempt,
      answers: created.answers,
      remoteAnswerIds: new Set(created.answers.map((a) => a.id)),
      score: null,
      documentPdfUrl: docSource.pdfUrl,
      documentExternalUrl: docSource.externalUrl,
      documentCanEmbed: docSource.canEmbed,
      documentSourceLabel: docSource.sourceLabel,
    });
    setMode('workspace');
  };

  const handleOpenAttempt = async (attemptRecord: ExamAttemptRecord) => {
    if (!user) return;
    setActionError(null);
    setOpeningAttemptId(attemptRecord.id);
    try {
      const detail = await fetchAttemptDetail(user.uid, attemptRecord.id);
      const isActive = isActiveAttemptStatus(detail.attempt.status);

      if (isActive) {
        const localDraft = loadExamDraftLocally(user.uid, detail.attempt.id);
        const baseRemoteAnswers =
          detail.answers.length > 0
            ? detail.answers
            : [buildDefaultPaperNotesDraft(detail.attempt.id)];
        const mergedAnswers = mergeRemoteAndLocalAnswers(baseRemoteAnswers, localDraft);
        const docSource = await resolveDocumentSource(user.uid, detail.attempt);

        const resumedElapsed =
          localDraft && localDraft.elapsedSeconds > detail.attempt.elapsedSeconds
            ? localDraft.elapsedSeconds
            : detail.attempt.elapsedSeconds;

        setSession({
          attempt: { ...detail.attempt, elapsedSeconds: resumedElapsed },
          answers: mergedAnswers,
          remoteAnswerIds: new Set(detail.answers.map((a) => a.id)),
          score: detail.score,
          documentPdfUrl: docSource.pdfUrl,
          documentExternalUrl: docSource.externalUrl,
          documentCanEmbed: docSource.canEmbed,
          documentSourceLabel: docSource.sourceLabel,
        });
        setMode('workspace');
      } else {
        setSession({
          attempt: detail.attempt,
          answers: detail.answers,
          remoteAnswerIds: new Set(detail.answers.map((a) => a.id)),
          score: detail.score,
          documentPdfUrl: null,
          documentExternalUrl: null,
          documentCanEmbed: false,
        });
        setMode('review');
      }
    } catch (err) {
      setActionError(formatAppError(err));
    } finally {
      setOpeningAttemptId(null);
    }
  };

  const handleAttemptFinished = async (nextStatus: 'submitted' | 'abandoned') => {
    if (!user || !session) return;
    await loadHistory();
    try {
      const refreshed = await fetchAttemptDetail(user.uid, session.attempt.id);
      setSession({
        attempt: refreshed.attempt,
        answers: refreshed.answers,
        remoteAnswerIds: new Set(refreshed.answers.map((a) => a.id)),
        score: refreshed.score,
        documentPdfUrl: null,
        documentExternalUrl: null,
        documentCanEmbed: false,
      });
      setMode('review');
    } catch {
      setSession((prev) =>
        prev
          ? {
              ...prev,
              attempt: { ...prev.attempt, status: nextStatus },
              documentPdfUrl: null,
            }
          : null,
      );
      setMode('review');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!user || !deleteTarget) return;
    setDeleting(true);
    setActionError(null);
    try {
      await deleteExamAttempt(user.uid, deleteTarget.id);
      setAttempts((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setActionError(formatAppError(err));
    } finally {
      setDeleting(false);
    }
  };

  const filteredAttempts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return attempts.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (a.paperTitle ?? '').toLowerCase().includes(q) ||
        a.subjectCode.toLowerCase().includes(q) ||
        (a.paperCode ?? '').toLowerCase().includes(q)
      );
    });
  }, [attempts, searchQuery, statusFilter]);

  const activeCount = attempts.filter((a) => isActiveAttemptStatus(a.status)).length;
  const submittedCount = attempts.filter((a) => a.status === 'submitted').length;
  const scoredCount = attempts.filter((a) => typeof a.score === 'number').length;

  if (mode === 'workspace' && user && session) {
    return (
      <ExamWorkspace
        userId={user.uid}
        attempt={session.attempt}
        initialAnswers={session.answers}
        initialRemoteAnswerIds={session.remoteAnswerIds}
        documentPdfUrl={session.documentPdfUrl}
        documentExternalUrl={session.documentExternalUrl}
        documentCanEmbed={session.documentCanEmbed}
        documentSourceLabel={session.documentSourceLabel}
        onExitToHistory={() => {
          setSession(null);
          setMode('history');
          void loadHistory();
        }}
        onAttemptFinished={(nextStatus) => {
          void handleAttemptFinished(nextStatus);
        }}
      />
    );
  }

  if (mode === 'review' && user && session) {
    return (
      <AttemptReviewView
        userId={user.uid}
        attempt={session.attempt}
        answers={session.answers}
        initialScore={session.score}
        onBack={() => {
          setSession(null);
          setMode('history');
          void loadHistory();
        }}
        onScoreSaved={(savedScore) => {
          setAttempts((prev) =>
            prev.map((a) =>
              a.id === savedScore.attemptId
                ? {
                    ...a,
                    score: savedScore.awardedMarks,
                    totalMarks: savedScore.totalMarks,
                    scoreIsStudentEntered: true,
                  }
                : a,
            ),
          );
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Simulator"
        description="Run timed or untimed attempts using permitted Cambridge repository links or your own stored PDFs, with resilient autosave and manual self-scoring."
        actions={
          <Button
            type="button"
            onClick={() => {
              setPreselectedTarget(null);
              setStartDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Attempt
          </Button>
        }
      />

      {listError && (
        <Alert variant="danger" title="Could not load attempts" description={listError} />
      )}
      {actionError && (
        <Alert variant="danger" title="Attempt action failed" description={actionError} />
      )}

      {/* Compact Overview Metrics */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-[var(--pp-text-muted)]">Active / paused</p>
          <p className="mt-1 text-2xl font-semibold text-[var(--pp-text-primary)] tabular-nums">
            {activeCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--pp-text-muted)]">Submitted attempts</p>
          <p className="mt-1 text-2xl font-semibold text-[var(--pp-text-primary)] tabular-nums">
            {submittedCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[var(--pp-text-muted)]">Scored (student-entered)</p>
          <p className="mt-1 text-2xl font-semibold text-[var(--pp-text-primary)] tabular-nums">
            {scoredCount}
          </p>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-1">
          <Input
            label="Search attempt history"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by paper title, syllabus, or component…"
          />
        </div>
        <div className="w-full sm:w-48">
          <Select
            label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | AttemptStatus)}
            options={[
              { value: 'all', label: 'All statuses' },
              ...ATTEMPT_STATUSES.map((s) => ({
                value: s,
                label: ATTEMPT_STATUS_LABELS[s],
              })),
            ]}
          />
        </div>
      </div>

      {/* Attempt List */}
      {loadingList ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : filteredAttempts.length === 0 ? (
        <EmptyState
          icon={<Timer className="h-6 w-6" aria-hidden="true" />}
          title={attempts.length === 0 ? 'No exam attempts yet' : 'No matching attempts'}
          description={
            attempts.length === 0
              ? 'Start an attempt from a Cambridge repository paper or a student-owned PDF stored in your Paper Library.'
              : 'Adjust your search query or status filter to view other attempts.'
          }
          actions={
            attempts.length === 0 ? (
              <>
                <Button
                  type="button"
                  onClick={() => {
                    setPreselectedTarget(null);
                    setStartDialogOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Start First Attempt
                </Button>
                <Button type="button" variant="secondary" onClick={() => navigate('/repository')}>
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  Browse Repository
                </Button>
              </>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredAttempts.map((item) => {
            const isActive = isActiveAttemptStatus(item.status);
            const hasLocalPending = pendingSyncIds.has(item.id);
            const hasScore = typeof item.score === 'number' && typeof item.totalMarks === 'number';
            return (
              <Card
                key={item.id}
                className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-sm font-semibold text-[var(--pp-text-primary)]">
                      {item.paperTitle ?? item.subjectCode}
                    </h3>
                    <Badge variant={getStatusBadgeVariant(item.status)}>
                      {ATTEMPT_STATUS_LABELS[item.status]}
                    </Badge>
                    {hasLocalPending && isActive && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-500">
                        <CloudOff className="h-3 w-3" aria-hidden="true" />
                        Pending sync
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[var(--pp-text-secondary)]">
                    {[
                      item.qualification,
                      item.subjectCode,
                      item.paperCode,
                      ATTEMPT_RESOURCE_SOURCE_LABELS[item.resourceSource],
                      formatDateShort(item.updatedAt),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--pp-text-muted)] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatDurationClock(item.elapsedSeconds)}
                    </span>
                    <span>
                      {item.answeredCount}/{item.questionCount} sections filled
                    </span>
                    {item.flaggedCount > 0 && <span>{item.flaggedCount} flagged</span>}
                    {hasScore && (
                      <span className="font-medium text-[var(--pp-text-primary)]">
                        {item.score}/{item.totalMarks} (student-entered)
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    type="button"
                    variant={isActive ? 'primary' : 'secondary'}
                    size="sm"
                    loading={openingAttemptId === item.id}
                    onClick={() => void handleOpenAttempt(item)}
                  >
                    {isActive ? (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        Resume
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        {item.status === 'submitted' ? 'Review & Score' : 'Review'}
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleteTarget(item)}
                    aria-label={`Delete attempt ${item.paperTitle ?? item.subjectCode}`}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[var(--pp-text-muted)] hover:text-rose-500" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Start Attempt Dialog */}
      <StartAttemptDialog
        key={`${preselectedTarget?.resourceSource ?? 'default'}:${preselectedTarget?.paperId ?? 'manual'}:${startDialogOpen ? 'open' : 'closed'}`}
        open={startDialogOpen}
        onClose={() => {
          setStartDialogOpen(false);
          setPreselectedTarget(null);
        }}
        personalResources={personalResources}
        localStoredIds={localStoredIds}
        repositoryResources={repositoryResources}
        preselectedTarget={preselectedTarget}
        onStart={handleStartAttempt}
      />

      {/* Delete Confirmation */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete exam attempt?"
        description="This permanently removes the attempt record and any associated score from your history."
        maxWidthClass="max-w-md"
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={deleting}
              onClick={() => void handleDeleteConfirm()}
            >
              Delete Attempt
            </Button>
          </div>
        }
      >
        <p className="text-xs text-[var(--pp-text-secondary)]">
          Attempt: <strong>{deleteTarget?.paperTitle ?? deleteTarget?.subjectCode}</strong>
        </p>
      </Dialog>
    </div>
  );
}
