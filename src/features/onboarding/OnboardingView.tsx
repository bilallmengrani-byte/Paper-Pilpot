import { useMemo, useState, type FormEvent } from 'react';
import {
  createSubjectInputSchema,
  createSyllabusInputSchema,
  EXAM_BOARDS,
  EXAM_SESSIONS,
  ONBOARDING_TOTAL_STEPS,
  QUALIFICATIONS,
  type ExamBoard,
  type ExamSession,
  type OnboardingDraft,
  type Profile,
  type ProfileUpdatePayload,
  type Qualification,
  type Subject,
  type Syllabus,
  type UserSubject,
  type UserSubjectSelection,
} from '@paperpilot/shared';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  FlaskConical,
  FolderTree,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AuthorisedMetadataDialog,
  SubjectSelector,
  SyllabusSelector,
  TopicHierarchyEditor,
} from '../../components/academic';
import { Alert, Badge, Button, Card, Input, PageHeader, Select } from '../../components/ui';
import { useAcademic } from '../../lib/academic';
import {
  clearOnboardingDraft,
  loadOnboardingDraft,
  saveOnboardingDraft,
} from '../../lib/academicRepository';
import { useAuth } from '../../lib/auth';
import { formatAppError } from '../../lib/firebase';
import { useRouter } from '../../lib/router';

const STEP_META = [
  { step: 1, title: 'Examination Board', short: 'Board' },
  { step: 2, title: 'Qualification', short: 'Qualification' },
  { step: 3, title: 'Your Subjects', short: 'Subjects' },
  { step: 4, title: 'Syllabus Versions', short: 'Syllabuses' },
  { step: 5, title: 'Examination Dates', short: 'Exam Dates' },
  { step: 6, title: 'Revision Goal & Review', short: 'Goal' },
] as const;

const GOAL_PRESETS = [20, 30, 45, 60, 90] as const;

interface OnboardingWizardProps {
  userId: string;
  profile: Profile;
  initialDraft: OnboardingDraft | null;
  initialUserSubjects: UserSubject[];
  onSaveProfile: (input: ProfileUpdatePayload) => Promise<Profile>;
}

function OnboardingWizard({
  userId,
  profile,
  initialDraft,
  initialUserSubjects,
  onSaveProfile,
}: OnboardingWizardProps) {
  const { navigate } = useRouter();
  const {
    subjects,
    syllabuses,
    topics,
    addSubject,
    addSyllabus,
    addTopic,
    removeTopic,
    saveEnrollments,
    importMetadataBundle,
    loadExampleRecords,
    clearExampleRecords,
  } = useAcademic();

  const [step, setStep] = useState<number>(() => initialDraft?.step ?? profile.onboardingStep ?? 1);
  const [board, setBoard] = useState<ExamBoard>(() => initialDraft?.board ?? profile.board);
  const [qualification, setQualification] = useState<Qualification>(
    () => initialDraft?.qualification ?? profile.qualification,
  );
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>(
    () => initialDraft?.selectedSubjectIds ?? initialUserSubjects.map((item) => item.subjectId),
  );
  const [syllabusBySubjectId, setSyllabusBySubjectId] = useState<Record<string, string | null>>(
    () => {
      if (initialDraft) return initialDraft.syllabusBySubjectId;
      const map: Record<string, string | null> = {};
      for (const item of initialUserSubjects) {
        map[item.subjectId] = item.syllabusId;
      }
      return map;
    },
  );
  const [examDatesBySubjectId, setExamDatesBySubjectId] = useState<Record<string, string>>(() => {
    if (initialDraft) return initialDraft.examDatesBySubjectId;
    const map: Record<string, string> = {};
    for (const item of initialUserSubjects) {
      if (item.examDate) map[item.subjectId] = item.examDate;
    }
    return map;
  });
  const [examSessionsBySubjectId, setExamSessionsBySubjectId] = useState<
    Record<string, ExamSession | ''>
  >(() => {
    if (initialDraft) return initialDraft.examSessionsBySubjectId;
    const map: Record<string, ExamSession | ''> = {};
    for (const item of initialUserSubjects) {
      if (item.examSession) map[item.subjectId] = item.examSession;
    }
    return map;
  });
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<number>(
    () => initialDraft?.dailyGoalMinutes ?? profile.dailyGoalMinutes ?? 45,
  );

  // Inline creation / import dialogs
  const [showAddSubjectForm, setShowAddSubjectForm] = useState(false);
  const [newSubjectCode, setNewSubjectCode] = useState('');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectSource, setNewSubjectSource] = useState<'authorised_manual' | 'student_custom'>(
    'student_custom',
  );
  const [importOpen, setImportOpen] = useState(false);

  const [addingSyllabusForSubjectId, setAddingSyllabusForSubjectId] = useState<string | null>(null);
  const [newSyllabusCode, setNewSyllabusCode] = useState('');
  const [newSyllabusVersion, setNewSyllabusVersion] = useState('');
  const [newSyllabusFrom, setNewSyllabusFrom] = useState('');
  const [newSyllabusTo, setNewSyllabusTo] = useState('');
  const [expandedTopicsSyllabusId, setExpandedTopicsSyllabusId] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const persistDraft = (overrides?: Partial<OnboardingDraft>) => {
    const draft: OnboardingDraft = {
      step,
      board,
      qualification,
      selectedSubjectIds,
      syllabusBySubjectId,
      examDatesBySubjectId,
      examSessionsBySubjectId,
      dailyGoalMinutes,
      updatedAt: new Date().toISOString(),
      ...overrides,
    };
    saveOnboardingDraft(userId, draft);
  };

  const selectedSubjects = useMemo(
    () =>
      selectedSubjectIds
        .map((id) => subjects.find((s) => s.id === id))
        .filter((s): s is Subject =>
          Boolean(s && s.board === board && s.qualification === qualification),
        ),
    [selectedSubjectIds, subjects, board, qualification],
  );

  const syllabusCountsBySubjectId = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const syl of syllabuses) {
      if (syl.board === board && syl.qualification === qualification) {
        counts[syl.subjectId] = (counts[syl.subjectId] ?? 0) + 1;
      }
    }
    return counts;
  }, [syllabuses, board, qualification]);

  const hasExampleData = useMemo(
    () => subjects.some((s) => s.isSampleData) || syllabuses.some((s) => s.isSampleData),
    [subjects, syllabuses],
  );

  const goToStep = async (nextStep: number) => {
    setError(null);
    setNotice(null);

    if (nextStep > 3 && selectedSubjects.length === 0) {
      setError('Select or add at least one subject before continuing.');
      return;
    }

    const bounded = Math.max(1, Math.min(ONBOARDING_TOTAL_STEPS, nextStep));
    setStep(bounded);
    persistDraft({ step: bounded });

    // Best-effort save of onboarding step checkpoint to Firestore
    try {
      await onSaveProfile({
        displayName: profile.displayName,
        board,
        qualification,
        timezone: profile.timezone,
        dailyGoalMinutes,
        onboardingStep: bounded,
        onboardingCompleted: profile.onboardingCompleted,
      });
    } catch {
      // Draft remains safely persisted locally even if offline
    }
  };

  const handleQualificationChange = (nextQual: Qualification) => {
    setQualification(nextQual);
    const compatibleIds = selectedSubjectIds.filter((id) => {
      const sub = subjects.find((s) => s.id === id);
      return sub && sub.board === board && sub.qualification === nextQual;
    });
    setSelectedSubjectIds(compatibleIds);
    persistDraft({ qualification: nextQual, selectedSubjectIds: compatibleIds });
  };

  const handleCreateSubject = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const parsed = createSubjectInputSchema.safeParse({
      board,
      qualification,
      subjectCode: newSubjectCode,
      subjectName: newSubjectName,
      sourceType: newSubjectSource,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check subject code and name.');
      return;
    }

    setBusy(true);
    try {
      const created = await addSubject(parsed.data);
      const nextSelected = Array.from(new Set([...selectedSubjectIds, created.id]));
      setSelectedSubjectIds(nextSelected);
      persistDraft({ selectedSubjectIds: nextSelected });
      setNewSubjectCode('');
      setNewSubjectName('');
      setShowAddSubjectForm(false);
      setNotice(`Added "${created.subjectName}" (${created.subjectCode}).`);
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSyllabus = async (event: FormEvent, subject: Subject) => {
    event.preventDefault();
    setError(null);
    const parsed = createSyllabusInputSchema.safeParse({
      subjectId: subject.id,
      board: subject.board,
      qualification: subject.qualification,
      syllabusCode: newSyllabusCode,
      syllabusVersion: newSyllabusVersion,
      effectiveFrom: newSyllabusFrom || undefined,
      effectiveTo: newSyllabusTo || undefined,
      sourceType:
        subject.sourceType === 'development_example' ? 'development_example' : 'authorised_manual',
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check syllabus code and version.');
      return;
    }

    setBusy(true);
    try {
      const created = await addSyllabus(parsed.data);
      const nextMap = { ...syllabusBySubjectId, [subject.id]: created.id };
      setSyllabusBySubjectId(nextMap);
      persistDraft({ syllabusBySubjectId: nextMap });
      setAddingSyllabusForSubjectId(null);
      setNewSyllabusCode('');
      setNewSyllabusVersion('');
      setNewSyllabusFrom('');
      setNewSyllabusTo('');
      setExpandedTopicsSyllabusId(created.id);
      setNotice(`Added syllabus version "${created.syllabusCode} (${created.syllabusVersion})".`);
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLoadExamples = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const created = await loadExampleRecords(qualification);
      const nextIds = Array.from(new Set([...selectedSubjectIds, ...created.map((s) => s.id)]));
      setSelectedSubjectIds(nextIds);
      persistDraft({ selectedSubjectIds: nextIds });
      setNotice(
        `Loaded clearly labelled ${qualification} development example subjects and topic outlines.`,
      );
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleClearExamples = async () => {
    setError(null);
    setBusy(true);
    try {
      await clearExampleRecords();
      const remainingIds = selectedSubjectIds.filter((id) => {
        const sub = subjects.find((s) => s.id === id);
        return sub && !sub.isSampleData;
      });
      setSelectedSubjectIds(remainingIds);
      persistDraft({ selectedSubjectIds: remainingIds });
      setNotice('Removed development example records.');
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteOnboarding = async () => {
    setError(null);
    if (selectedSubjects.length === 0) {
      setError('Please select at least one subject before finishing.');
      return;
    }
    if (!Number.isInteger(dailyGoalMinutes) || dailyGoalMinutes < 10 || dailyGoalMinutes > 600) {
      setError('Daily revision goal must be a whole number between 10 and 600 minutes.');
      return;
    }

    const selections: UserSubjectSelection[] = selectedSubjects.map((sub) => {
      const candidateSylId = syllabusBySubjectId[sub.id] ?? null;
      const validSyl: Syllabus | undefined = candidateSylId
        ? syllabuses.find(
            (sy) =>
              sy.id === candidateSylId &&
              sy.subjectId === sub.id &&
              sy.board === board &&
              sy.qualification === qualification,
          )
        : undefined;
      const rawDate = (examDatesBySubjectId[sub.id] ?? '').trim();
      const rawSession = examSessionsBySubjectId[sub.id] || undefined;

      return {
        board,
        qualification,
        subjectId: sub.id,
        syllabusId: validSyl ? validSyl.id : null,
        examDate: rawDate || undefined,
        examSession: rawSession,
      };
    });

    setBusy(true);
    try {
      await saveEnrollments(selections);
      await onSaveProfile({
        displayName: profile.displayName,
        board,
        qualification,
        timezone: profile.timezone,
        dailyGoalMinutes,
        onboardingCompleted: true,
        onboardingStep: ONBOARDING_TOTAL_STEPS,
      });
      clearOnboardingDraft(userId);
      navigate('/');
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Academic Setup & Onboarding"
        description="Configure your examination board, qualification, subjects, syllabus versions, and optional exam dates."
        breadcrumbs={[
          { label: 'Dashboard', onClick: () => navigate('/') },
          { label: 'Onboarding' },
        ]}
        actions={
          <Button type="button" variant="ghost" size="sm" onClick={() => navigate('/')}>
            Save & continue later
          </Button>
        }
      />

      {/* Step progress bar */}
      <nav aria-label="Onboarding steps" className="mb-6">
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {STEP_META.map((item) => {
            const isCurrent = item.step === step;
            const isDone = item.step < step;
            return (
              <li key={item.step}>
                <button
                  type="button"
                  onClick={() => {
                    if (item.step <= step) {
                      void goToStep(item.step);
                    }
                  }}
                  disabled={item.step > step}
                  className={[
                    'flex w-full items-center gap-2 rounded-[var(--pp-radius-md)] border px-3 py-2 text-left text-xs font-medium transition-colors',
                    isCurrent
                      ? 'border-[var(--pp-accent)] bg-[var(--pp-accent-subtle)] text-[var(--pp-text-primary)]'
                      : isDone
                        ? 'border-[var(--pp-border)] bg-[var(--pp-surface)] text-[var(--pp-text-primary)] hover:bg-[var(--pp-surface-elevated)]'
                        : 'cursor-not-allowed border-[var(--pp-border)] bg-[var(--pp-bg)] text-[var(--pp-text-muted)]',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] tabular-nums',
                      isCurrent
                        ? 'bg-[var(--pp-accent)] text-white'
                        : isDone
                          ? 'bg-[var(--pp-success)]/20 text-[var(--pp-success)]'
                          : 'bg-[var(--pp-surface-elevated)] text-[var(--pp-text-muted)]',
                    ].join(' ')}
                  >
                    {isDone ? <Check className="h-3 w-3" aria-hidden="true" /> : item.step}
                  </span>
                  <span className="truncate">{item.short}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="space-y-4">
        {initialDraft && (
          <Alert
            variant="info"
            title={`Resumed at step ${step} of ${ONBOARDING_TOTAL_STEPS}`}
            description="Your previous academic setup progress was restored automatically."
          />
        )}

        {error && <Alert variant="danger" title="Check academic setup" description={error} />}
        {notice && <Alert variant="success" title="Updated" description={notice} />}

        <Card padding="lg">
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-[var(--pp-text-primary)]">
                  Step 1: Select Examination Board
                </h2>
                <p className="mt-1 text-sm text-[var(--pp-text-secondary)]">
                  Choose the examination board you are preparing for. PaperPilot is an independent
                  study platform and is not affiliated with Cambridge International.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {EXAM_BOARDS.map((item) => {
                  const selected = board === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setBoard(item);
                        persistDraft({ board: item });
                      }}
                      className={[
                        'flex items-center justify-between rounded-[var(--pp-radius-lg)] border p-4 text-left transition-colors',
                        selected
                          ? 'border-[var(--pp-accent)] bg-[var(--pp-accent-subtle)]'
                          : 'border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] hover:border-[var(--pp-accent)]/60',
                      ].join(' ')}
                    >
                      <div>
                        <p className="text-sm font-semibold text-[var(--pp-text-primary)]">
                          {item}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--pp-text-secondary)]">
                          IGCSE, O-Level, AS-Level &amp; A-Level preparation pathways
                        </p>
                      </div>
                      {selected && (
                        <CheckCircle2
                          className="h-5 w-5 text-[var(--pp-accent)]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-[var(--pp-text-primary)]">
                  Step 2: Select Qualification
                </h2>
                <p className="mt-1 text-sm text-[var(--pp-text-secondary)]">
                  Subjects and syllabus versions are strictly validated against your chosen
                  qualification.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {QUALIFICATIONS.map((item) => {
                  const selected = qualification === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => handleQualificationChange(item)}
                      className={[
                        'flex items-center justify-between rounded-[var(--pp-radius-lg)] border p-4 text-left transition-colors',
                        selected
                          ? 'border-[var(--pp-accent)] bg-[var(--pp-accent-subtle)]'
                          : 'border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] hover:border-[var(--pp-accent)]/60',
                      ].join(' ')}
                    >
                      <div>
                        <p className="text-sm font-semibold text-[var(--pp-text-primary)]">
                          {board} {item}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--pp-text-secondary)]">
                          {item === 'IGCSE'
                            ? 'International General Certificate of Secondary Education'
                            : item === 'O-Level'
                              ? 'Cambridge O-Level qualification track'
                              : item === 'AS-Level'
                                ? 'Cambridge International Advanced Subsidiary Level'
                                : 'Cambridge International Advanced Level (A2 / Full A Level)'}
                        </p>
                      </div>
                      {selected && (
                        <CheckCircle2
                          className="h-5 w-5 text-[var(--pp-accent)]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-[var(--pp-text-primary)]">
                    Step 3: Configure &amp; Select Subjects ({qualification})
                  </h2>
                  <p className="mt-1 text-sm text-[var(--pp-text-secondary)]">
                    Add your own subjects, import authorised metadata JSON, or load clearly labelled
                    development examples to test the workflow.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<Upload className="h-3.5 w-3.5" />}
                    onClick={() => setImportOpen(true)}
                    disabled={busy}
                  >
                    Import JSON
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<FlaskConical className="h-3.5 w-3.5" />}
                    onClick={() => void handleLoadExamples()}
                    loading={busy}
                  >
                    Load examples
                  </Button>
                  {hasExampleData && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                      onClick={() => void handleClearExamples()}
                      disabled={busy}
                    >
                      Clear examples
                    </Button>
                  )}
                </div>
              </div>

              {showAddSubjectForm && (
                <form
                  onSubmit={handleCreateSubject}
                  className="space-y-4 rounded-[var(--pp-radius-lg)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] p-4"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-[var(--pp-text-primary)]">
                      Add {board} {qualification} Subject
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowAddSubjectForm(false)}
                      className="text-xs text-[var(--pp-text-muted)] hover:text-[var(--pp-text-primary)]"
                    >
                      Close
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <Input
                      label="Subject code"
                      placeholder="e.g. MATH-EXT"
                      value={newSubjectCode}
                      onChange={(e) => setNewSubjectCode(e.target.value)}
                      disabled={busy}
                      helperText="Letters, numbers, hyphens or underscores."
                    />
                    <Input
                      label="Subject name"
                      placeholder="e.g. Mathematics"
                      value={newSubjectName}
                      onChange={(e) => setNewSubjectName(e.target.value)}
                      disabled={busy}
                    />
                    <Select
                      label="Metadata source"
                      value={newSubjectSource}
                      onChange={(e) =>
                        setNewSubjectSource(
                          e.target.value as 'authorised_manual' | 'student_custom',
                        )
                      }
                      options={[
                        { label: 'Student configuration', value: 'student_custom' },
                        { label: 'Authorised school/board metadata', value: 'authorised_manual' },
                      ]}
                      disabled={busy}
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      loading={busy}
                      leftIcon={<Plus className="h-3.5 w-3.5" />}
                    >
                      Save subject
                    </Button>
                  </div>
                </form>
              )}

              <SubjectSelector
                subjects={subjects}
                board={board}
                qualification={qualification}
                selectedIds={selectedSubjectIds}
                onChange={(nextIds) => {
                  setSelectedSubjectIds(nextIds);
                  persistDraft({ selectedSubjectIds: nextIds });
                }}
                syllabusCountsBySubjectId={syllabusCountsBySubjectId}
                onAddSubjectClick={() => setShowAddSubjectForm(true)}
                disabled={busy}
              />
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-[var(--pp-text-primary)]">
                  Step 4: Choose Syllabus Versions &amp; Topics
                </h2>
                <p className="mt-1 text-sm text-[var(--pp-text-secondary)]">
                  Choose a syllabus version when valid metadata exists, or add your own syllabus
                  outline and nested topics. Leaving a syllabus unset is always allowed.
                </p>
              </div>

              <div className="divide-y divide-[var(--pp-border)] rounded-[var(--pp-radius-lg)] border border-[var(--pp-border)]">
                {selectedSubjects.map((subject) => {
                  const chosenSyllabusId = syllabusBySubjectId[subject.id] ?? null;
                  const chosenSyllabus = chosenSyllabusId
                    ? (syllabuses.find((s) => s.id === chosenSyllabusId) ?? null)
                    : null;
                  const isAddingSyllabus = addingSyllabusForSubjectId === subject.id;
                  const isTopicsOpen =
                    chosenSyllabus !== null && expandedTopicsSyllabusId === chosenSyllabus.id;

                  return (
                    <div key={subject.id} className="space-y-3 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <BookOpen
                            className="h-4 w-4 text-[var(--pp-accent)]"
                            aria-hidden="true"
                          />
                          <span className="font-mono text-xs font-medium text-[var(--pp-accent)] tabular-nums">
                            {subject.subjectCode}
                          </span>
                          <span className="text-sm font-semibold text-[var(--pp-text-primary)]">
                            {subject.subjectName}
                          </span>
                          {subject.isSampleData && (
                            <Badge variant="warning">Development Example</Badge>
                          )}
                        </div>

                        {chosenSyllabus && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            leftIcon={<FolderTree className="h-3.5 w-3.5" />}
                            onClick={() =>
                              setExpandedTopicsSyllabusId(isTopicsOpen ? null : chosenSyllabus.id)
                            }
                          >
                            {isTopicsOpen ? 'Hide topics' : 'Configure topics'}
                          </Button>
                        )}
                      </div>

                      <SyllabusSelector
                        subject={subject}
                        syllabuses={syllabuses}
                        value={chosenSyllabusId}
                        onChange={(nextSylId) => {
                          const nextMap = { ...syllabusBySubjectId, [subject.id]: nextSylId };
                          setSyllabusBySubjectId(nextMap);
                          persistDraft({ syllabusBySubjectId: nextMap });
                        }}
                        onAddSyllabusClick={() =>
                          setAddingSyllabusForSubjectId(isAddingSyllabus ? null : subject.id)
                        }
                        disabled={busy}
                      />

                      {isAddingSyllabus && (
                        <form
                          onSubmit={(e) => void handleCreateSyllabus(e, subject)}
                          className="space-y-3 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] p-3.5"
                        >
                          <p className="text-xs font-medium text-[var(--pp-text-primary)]">
                            New syllabus version for {subject.subjectName}
                          </p>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <Input
                              label="Syllabus code"
                              placeholder="e.g. SYL-01"
                              value={newSyllabusCode}
                              onChange={(e) => setNewSyllabusCode(e.target.value)}
                              disabled={busy}
                            />
                            <Input
                              label="Version / years"
                              placeholder="e.g. 2026-2028"
                              value={newSyllabusVersion}
                              onChange={(e) => setNewSyllabusVersion(e.target.value)}
                              disabled={busy}
                            />
                            <Input
                              label="Effective from (optional)"
                              placeholder="e.g. 2026-01-01"
                              value={newSyllabusFrom}
                              onChange={(e) => setNewSyllabusFrom(e.target.value)}
                              disabled={busy}
                            />
                            <Input
                              label="Effective to (optional)"
                              placeholder="e.g. 2028-12-31"
                              value={newSyllabusTo}
                              onChange={(e) => setNewSyllabusTo(e.target.value)}
                              disabled={busy}
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setAddingSyllabusForSubjectId(null)}
                            >
                              Cancel
                            </Button>
                            <Button type="submit" variant="primary" size="sm" loading={busy}>
                              Save syllabus
                            </Button>
                          </div>
                        </form>
                      )}

                      {isTopicsOpen && chosenSyllabus && (
                        <TopicHierarchyEditor
                          subject={subject}
                          syllabus={chosenSyllabus}
                          topics={topics}
                          onAddTopic={addTopic}
                          onDeleteTopic={removeTopic}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-[var(--pp-text-primary)]">
                  Step 5: Optional Examination Dates
                </h2>
                <p className="mt-1 text-sm text-[var(--pp-text-secondary)]">
                  Add known examination dates and sessions to enable exam countdowns on your
                  Dashboard. Leave any subject blank if your timetable is not finalised yet.
                </p>
              </div>

              <div className="divide-y divide-[var(--pp-border)] rounded-[var(--pp-radius-lg)] border border-[var(--pp-border)]">
                {selectedSubjects.map((subject) => {
                  const currentDate = examDatesBySubjectId[subject.id] ?? '';
                  const currentSession = examSessionsBySubjectId[subject.id] ?? '';
                  return (
                    <div
                      key={subject.id}
                      className="grid grid-cols-1 gap-3 p-4 md:grid-cols-12 md:items-end"
                    >
                      <div className="md:col-span-5">
                        <div className="flex items-center gap-2">
                          <Calendar
                            className="h-4 w-4 text-[var(--pp-accent)]"
                            aria-hidden="true"
                          />
                          <span className="font-mono text-xs text-[var(--pp-accent)] tabular-nums">
                            {subject.subjectCode}
                          </span>
                          <span className="text-sm font-medium text-[var(--pp-text-primary)]">
                            {subject.subjectName}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--pp-text-muted)]">
                          Optional target sitting
                        </p>
                      </div>

                      <div className="md:col-span-4">
                        <Input
                          label="Exam date (optional)"
                          type="date"
                          value={currentDate}
                          onChange={(e) => {
                            const nextDates = {
                              ...examDatesBySubjectId,
                              [subject.id]: e.target.value,
                            };
                            setExamDatesBySubjectId(nextDates);
                            persistDraft({ examDatesBySubjectId: nextDates });
                          }}
                        />
                      </div>

                      <div className="md:col-span-3">
                        <Select
                          label="Session (optional)"
                          value={currentSession}
                          onChange={(e) => {
                            const nextSessions = {
                              ...examSessionsBySubjectId,
                              [subject.id]: e.target.value as ExamSession | '',
                            };
                            setExamSessionsBySubjectId(nextSessions);
                            persistDraft({ examSessionsBySubjectId: nextSessions });
                          }}
                          options={[
                            { label: 'Not specified', value: '' },
                            ...EXAM_SESSIONS.map((sess) => ({ label: sess, value: sess })),
                          ]}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-semibold text-[var(--pp-text-primary)]">
                  Step 6: Set Daily Revision Goal &amp; Confirm
                </h2>
                <p className="mt-1 text-sm text-[var(--pp-text-secondary)]">
                  Choose a sustainable daily study target. You can update every subject, syllabus,
                  exam date, and goal anytime in Settings.
                </p>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-medium text-[var(--pp-text-secondary)]">
                  Quick goal presets (minutes per day)
                </p>
                <div className="flex flex-wrap gap-2">
                  {GOAL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setDailyGoalMinutes(preset);
                        persistDraft({ dailyGoalMinutes: preset });
                      }}
                      className={[
                        'rounded-[var(--pp-radius-md)] border px-3 py-1.5 text-xs font-medium tabular-nums transition-colors',
                        dailyGoalMinutes === preset
                          ? 'border-[var(--pp-accent)] bg-[var(--pp-accent-subtle)] text-[var(--pp-text-primary)]'
                          : 'border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] text-[var(--pp-text-secondary)] hover:text-[var(--pp-text-primary)]',
                      ].join(' ')}
                    >
                      {preset} min
                    </button>
                  ))}
                </div>

                <div className="max-w-xs">
                  <Input
                    label="Custom daily revision goal (minutes)"
                    type="number"
                    min={10}
                    max={600}
                    value={String(dailyGoalMinutes)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      const nextGoal = Number.isFinite(val) ? val : 45;
                      setDailyGoalMinutes(nextGoal);
                      persistDraft({ dailyGoalMinutes: nextGoal });
                    }}
                    helperText="Realistic daily study target between 10 and 600 minutes."
                  />
                </div>
              </div>

              <div className="rounded-[var(--pp-radius-lg)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] p-4">
                <p className="text-xs font-medium text-[var(--pp-text-muted)] uppercase">
                  Configuration Summary
                </p>
                <p className="mt-1 text-sm font-medium text-[var(--pp-text-primary)] tabular-nums">
                  {board} · {qualification} · {selectedSubjects.length}{' '}
                  {selectedSubjects.length === 1 ? 'subject' : 'subjects'} · {dailyGoalMinutes} min
                  daily goal
                </p>

                <ul className="mt-3 divide-y divide-[var(--pp-border)] border-t border-[var(--pp-border)]">
                  {selectedSubjects.map((subject) => {
                    const sylId = syllabusBySubjectId[subject.id];
                    const syl = sylId ? syllabuses.find((s) => s.id === sylId) : undefined;
                    const examDate = examDatesBySubjectId[subject.id];
                    const examSession = examSessionsBySubjectId[subject.id];
                    return (
                      <li
                        key={subject.id}
                        className="flex flex-col gap-1 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <span className="font-medium text-[var(--pp-text-primary)]">
                          <span className="mr-2 font-mono text-[var(--pp-accent)] tabular-nums">
                            {subject.subjectCode}
                          </span>
                          {subject.subjectName}
                        </span>
                        <span className="text-[var(--pp-text-secondary)] tabular-nums">
                          {syl ? `${syl.syllabusCode} (${syl.syllabusVersion})` : 'Syllabus unset'}{' '}
                          ·{' '}
                          {examDate
                            ? `${examDate}${examSession ? ` (${examSession})` : ''}`
                            : 'No exam date'}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}

          {/* Footer navigation */}
          <div className="mt-6 flex items-center justify-between border-t border-[var(--pp-border)] pt-4">
            <Button
              type="button"
              variant="secondary"
              disabled={step <= 1 || busy}
              leftIcon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => void goToStep(step - 1)}
            >
              Back
            </Button>

            {step < ONBOARDING_TOTAL_STEPS ? (
              <Button
                type="button"
                variant="primary"
                disabled={busy}
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={() => void goToStep(step + 1)}
              >
                Continue
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                loading={busy}
                leftIcon={<Check className="h-4 w-4" />}
                onClick={() => void handleCompleteOnboarding()}
              >
                Complete Setup
              </Button>
            )}
          </div>
        </Card>
      </div>

      <AuthorisedMetadataDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={async (bundle) => {
          const summary = await importMetadataBundle(bundle);
          setNotice(
            `Imported ${summary.subjectsCreated} subjects, ${summary.syllabusesCreated} syllabuses, and ${summary.topicsCreated} topics.`,
          );
          return summary;
        }}
      />
    </div>
  );
}

export function OnboardingView() {
  const { user, profile, saveProfile } = useAuth();
  const { userSubjects, loading } = useAcademic();

  if (!user || !profile || loading) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Academic Setup & Onboarding"
          description="Loading your saved onboarding configuration..."
        />
        <Card>
          <p className="text-sm text-[var(--pp-text-secondary)]">
            Restoring your academic profile and subjects...
          </p>
        </Card>
      </div>
    );
  }

  const initialDraft = loadOnboardingDraft(user.uid);

  return (
    <OnboardingWizard
      key={user.uid}
      userId={user.uid}
      profile={profile}
      initialDraft={initialDraft}
      initialUserSubjects={userSubjects}
      onSaveProfile={saveProfile}
    />
  );
}
