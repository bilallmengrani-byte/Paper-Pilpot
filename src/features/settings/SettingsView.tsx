import { useMemo, useState, type FormEvent } from 'react';
import {
  createSubjectInputSchema,
  createSyllabusInputSchema,
  EXAM_BOARDS,
  EXAM_SESSIONS,
  QUALIFICATIONS,
  type ExamBoard,
  type ExamSession,
  type Profile,
  type Qualification,
  type Subject,
  type UserSubject,
  type UserSubjectSelection,
} from '@paperpilot/shared';
import {
  BookOpen,
  FlaskConical,
  Moon,
  Plus,
  RotateCcw,
  Save,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AuthorisedMetadataDialog,
  SubjectSelector,
  SyllabusSelector,
  TopicHierarchyEditor,
} from '../../components/academic';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  PageHeader,
  Select,
  Tabs,
} from '../../components/ui';
import { useAcademic } from '../../lib/academic';
import { useAuth } from '../../lib/auth';
import { formatAppError } from '../../lib/firebase';
import { useRouter } from '../../lib/router';
import { useTheme } from '../../lib/theme';

interface AcademicSetupPanelProps {
  profile: Profile;
  userSubjects: UserSubject[];
}

function AcademicSetupPanel({ profile, userSubjects }: AcademicSetupPanelProps) {
  const { navigate } = useRouter();
  const { saveProfile } = useAuth();
  const { subjects, syllabuses, saveEnrollments } = useAcademic();

  const [board, setBoard] = useState<ExamBoard>(profile.board);
  const [qualification, setQualification] = useState<Qualification>(profile.qualification);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<string>(
    String(profile.dailyGoalMinutes),
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    userSubjects.map((item) => item.subjectId),
  );
  const [syllabusBySubjectId, setSyllabusBySubjectId] = useState<Record<string, string | null>>(
    () => {
      const map: Record<string, string | null> = {};
      for (const item of userSubjects) {
        map[item.subjectId] = item.syllabusId;
      }
      return map;
    },
  );
  const [examDatesBySubjectId, setExamDatesBySubjectId] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const item of userSubjects) {
      if (item.examDate) map[item.subjectId] = item.examDate;
    }
    return map;
  });
  const [examSessionsBySubjectId, setExamSessionsBySubjectId] = useState<
    Record<string, ExamSession | ''>
  >(() => {
    const map: Record<string, ExamSession | ''> = {};
    for (const item of userSubjects) {
      if (item.examSession) map[item.subjectId] = item.examSession;
    }
    return map;
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const selectedSubjects = useMemo(
    () =>
      selectedIds
        .map((id) => subjects.find((s) => s.id === id))
        .filter((s): s is Subject =>
          Boolean(s && s.board === board && s.qualification === qualification),
        ),
    [selectedIds, subjects, board, qualification],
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

  const handleQualificationChange = (nextQual: Qualification) => {
    setQualification(nextQual);
    setSelectedIds((prev) =>
      prev.filter((id) => {
        const sub = subjects.find((s) => s.id === id);
        return sub && sub.board === board && sub.qualification === nextQual;
      }),
    );
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSavedNotice(null);

    const parsedGoal = Number(dailyGoalMinutes);
    if (!Number.isInteger(parsedGoal) || parsedGoal < 10 || parsedGoal > 600) {
      setError('Daily revision goal must be a whole number between 10 and 600 minutes.');
      return;
    }

    const selections: UserSubjectSelection[] = selectedSubjects.map((subject) => {
      const sylId = syllabusBySubjectId[subject.id] ?? null;
      const validSyl = sylId
        ? syllabuses.find(
            (s) =>
              s.id === sylId &&
              s.subjectId === subject.id &&
              s.board === board &&
              s.qualification === qualification,
          )
        : undefined;
      return {
        board,
        qualification,
        subjectId: subject.id,
        syllabusId: validSyl ? validSyl.id : null,
        examDate: examDatesBySubjectId[subject.id]?.trim() || undefined,
        examSession: examSessionsBySubjectId[subject.id] || undefined,
      };
    });

    setSaving(true);
    try {
      await saveEnrollments(selections);
      await saveProfile({
        displayName: profile.displayName,
        board,
        qualification,
        timezone: profile.timezone,
        dailyGoalMinutes: parsedGoal,
        onboardingCompleted: profile.onboardingCompleted || selections.length > 0,
        onboardingStep: profile.onboardingStep,
      });
      setSavedNotice('Academic configuration, subjects, syllabuses, and exam dates saved.');
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {error && <Alert variant="danger" title="Save failed" description={error} />}
      {savedNotice && <Alert variant="success" title="Saved" description={savedNotice} />}

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Board, Qualification &amp; Daily Goal</CardTitle>
            <CardDescription>
              Changes automatically enforce board and qualification matching across your selected
              subjects and syllabus versions.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            onClick={() => navigate('/onboarding')}
          >
            Guided Onboarding
          </Button>
        </CardHeader>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Select
            label="Examination board"
            value={board}
            onChange={(e) => setBoard(e.target.value as ExamBoard)}
            options={EXAM_BOARDS.map((b) => ({ label: b, value: b }))}
            disabled={saving}
          />
          <Select
            label="Qualification"
            value={qualification}
            onChange={(e) => handleQualificationChange(e.target.value as Qualification)}
            options={QUALIFICATIONS.map((q) => ({ label: q, value: q }))}
            disabled={saving}
          />
          <Input
            label="Daily revision goal (minutes)"
            type="number"
            min={10}
            max={600}
            value={dailyGoalMinutes}
            onChange={(e) => setDailyGoalMinutes(e.target.value)}
            disabled={saving}
            helperText="Between 10 and 600 minutes per day."
          />
        </div>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Enrolled Subjects</CardTitle>
            <CardDescription>
              Choose which configured {qualification} subjects appear on your Dashboard. To add new
              subjects or edit topic hierarchies, open the Syllabus &amp; Topics tab.
            </CardDescription>
          </div>
          <Badge variant="neutral">{selectedSubjects.length} selected</Badge>
        </CardHeader>

        <SubjectSelector
          subjects={subjects}
          board={board}
          qualification={qualification}
          selectedIds={selectedIds}
          onChange={setSelectedIds}
          syllabusCountsBySubjectId={syllabusCountsBySubjectId}
          disabled={saving}
        />
      </Card>

      {selectedSubjects.length > 0 && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Syllabus Versions &amp; Examination Dates</CardTitle>
              <CardDescription>
                Assign syllabus versions and optional examination dates per selected subject.
              </CardDescription>
            </div>
          </CardHeader>

          <div className="divide-y divide-[var(--pp-border)]">
            {selectedSubjects.map((subject) => (
              <div key={subject.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-medium text-[var(--pp-accent)] tabular-nums">
                    {subject.subjectCode}
                  </span>
                  <span className="text-sm font-semibold text-[var(--pp-text-primary)]">
                    {subject.subjectName}
                  </span>
                  {subject.isSampleData && <Badge variant="warning">Development Example</Badge>}
                </div>

                <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                  <div className="lg:col-span-6">
                    <SyllabusSelector
                      subject={subject}
                      syllabuses={syllabuses}
                      value={syllabusBySubjectId[subject.id] ?? null}
                      onChange={(sylId) =>
                        setSyllabusBySubjectId((prev) => ({ ...prev, [subject.id]: sylId }))
                      }
                      disabled={saving}
                    />
                  </div>
                  <div className="lg:col-span-3">
                    <Input
                      label="Exam date (optional)"
                      type="date"
                      value={examDatesBySubjectId[subject.id] ?? ''}
                      onChange={(e) =>
                        setExamDatesBySubjectId((prev) => ({
                          ...prev,
                          [subject.id]: e.target.value,
                        }))
                      }
                      disabled={saving}
                    />
                  </div>
                  <div className="lg:col-span-3">
                    <Select
                      label="Session (optional)"
                      value={examSessionsBySubjectId[subject.id] ?? ''}
                      onChange={(e) =>
                        setExamSessionsBySubjectId((prev) => ({
                          ...prev,
                          [subject.id]: e.target.value as ExamSession | '',
                        }))
                      }
                      options={[
                        { label: 'Not specified', value: '' },
                        ...EXAM_SESSIONS.map((s) => ({ label: s, value: s })),
                      ]}
                      disabled={saving}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="flex justify-end">
        <Button
          type="submit"
          variant="primary"
          loading={saving}
          leftIcon={<Save className="h-4 w-4" />}
        >
          Save Academic Setup
        </Button>
      </div>
    </form>
  );
}

function MetadataCataloguePanel({ defaultQualification }: { defaultQualification: Qualification }) {
  const {
    subjects,
    syllabuses,
    topics,
    addSubject,
    removeSubject,
    addSyllabus,
    removeSyllabus,
    addTopic,
    removeTopic,
    importMetadataBundle,
    loadExampleRecords,
    clearExampleRecords,
  } = useAcademic();

  const [board] = useState<ExamBoard>('Cambridge International');
  const [qualification, setQualification] = useState<Qualification>(defaultQualification);
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  const [activeSyllabusId, setActiveSyllabusId] = useState<string | null>(null);

  const [subjectCode, setSubjectCode] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [sourceType, setSourceType] = useState<'authorised_manual' | 'student_custom'>(
    'authorised_manual',
  );

  const [sylCode, setSylCode] = useState('');
  const [sylVersion, setSylVersion] = useState('');
  const [sylFrom, setSylFrom] = useState('');
  const [sylTo, setSylTo] = useState('');

  const [importOpen, setImportOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const scopedSubjects = useMemo(
    () => subjects.filter((s) => s.board === board && s.qualification === qualification),
    [subjects, board, qualification],
  );

  const selectedSubject =
    scopedSubjects.find((s) => s.id === activeSubjectId) ?? scopedSubjects[0] ?? null;

  const subjectSyllabuses = useMemo(
    () => (selectedSubject ? syllabuses.filter((sy) => sy.subjectId === selectedSubject.id) : []),
    [syllabuses, selectedSubject],
  );

  const selectedSyllabus =
    subjectSyllabuses.find((sy) => sy.id === activeSyllabusId) ?? subjectSyllabuses[0] ?? null;

  const hasExampleData = useMemo(
    () => subjects.some((s) => s.isSampleData) || syllabuses.some((s) => s.isSampleData),
    [subjects, syllabuses],
  );

  const handleCreateSubject = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const parsed = createSubjectInputSchema.safeParse({
      board,
      qualification,
      subjectCode,
      subjectName,
      sourceType,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check subject fields.');
      return;
    }
    setBusy(true);
    try {
      const created = await addSubject(parsed.data);
      setActiveSubjectId(created.id);
      setSubjectCode('');
      setSubjectName('');
      setNotice(`Added subject "${created.subjectName}" (${created.subjectCode}).`);
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSyllabus = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedSubject) return;
    setError(null);
    setNotice(null);

    const parsed = createSyllabusInputSchema.safeParse({
      subjectId: selectedSubject.id,
      board: selectedSubject.board,
      qualification: selectedSubject.qualification,
      syllabusCode: sylCode,
      syllabusVersion: sylVersion,
      effectiveFrom: sylFrom || undefined,
      effectiveTo: sylTo || undefined,
      sourceType:
        selectedSubject.sourceType === 'development_example'
          ? 'development_example'
          : 'authorised_manual',
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check syllabus fields.');
      return;
    }

    setBusy(true);
    try {
      const created = await addSyllabus(parsed.data);
      setActiveSyllabusId(created.id);
      setSylCode('');
      setSylVersion('');
      setSylFrom('');
      setSylTo('');
      setNotice(`Added syllabus "${created.syllabusCode} (${created.syllabusVersion})".`);
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && <Alert variant="danger" title="Metadata action failed" description={error} />}
      {notice && <Alert variant="success" title="Metadata updated" description={notice} />}

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Authorised &amp; Custom Syllabus Catalogue</CardTitle>
            <CardDescription>
              PaperPilot never invents Cambridge syllabus codes or topic lists. Add authorised
              subjects, syllabus versions, and nested topics here, or import a validated JSON
              metadata bundle.
            </CardDescription>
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
              onClick={() => {
                setError(null);
                setBusy(true);
                void loadExampleRecords(qualification)
                  .then(() =>
                    setNotice(
                      `Loaded clearly labelled ${qualification} development example records.`,
                    ),
                  )
                  .catch((err) => setError(formatAppError(err)))
                  .finally(() => setBusy(false));
              }}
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
                onClick={() => {
                  setError(null);
                  setBusy(true);
                  void clearExampleRecords()
                    .then(() => setNotice('Cleared all development example records.'))
                    .catch((err) => setError(formatAppError(err)))
                    .finally(() => setBusy(false));
                }}
                disabled={busy}
              >
                Clear examples
              </Button>
            )}
          </div>
        </CardHeader>

        <form
          onSubmit={handleCreateSubject}
          className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end"
        >
          <div className="md:col-span-2">
            <Select
              label="Qualification"
              value={qualification}
              onChange={(e) => {
                setQualification(e.target.value as Qualification);
                setActiveSubjectId(null);
                setActiveSyllabusId(null);
              }}
              options={QUALIFICATIONS.map((q) => ({ label: q, value: q }))}
              disabled={busy}
            />
          </div>
          <div className="md:col-span-2">
            <Input
              label="Subject code"
              placeholder="e.g. SUB-01"
              value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value)}
              disabled={busy}
            />
          </div>
          <div className="md:col-span-4">
            <Input
              label="Subject name"
              placeholder="e.g. Mathematics"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              disabled={busy}
            />
          </div>
          <div className="md:col-span-2">
            <Select
              label="Source"
              value={sourceType}
              onChange={(e) =>
                setSourceType(e.target.value as 'authorised_manual' | 'student_custom')
              }
              options={[
                { label: 'Authorised', value: 'authorised_manual' },
                { label: 'Student custom', value: 'student_custom' },
              ]}
              disabled={busy}
            />
          </div>
          <div className="md:col-span-2">
            <Button
              type="submit"
              variant="primary"
              className="w-full"
              loading={busy}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Add subject
            </Button>
          </div>
        </form>
      </Card>

      {scopedSubjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title={`No ${qualification} subjects in your metadata catalogue`}
          description="Add a subject above, import an authorised JSON bundle, or load clearly labelled development examples."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Card>
              <CardHeader>
                <CardTitle>Subjects ({scopedSubjects.length})</CardTitle>
              </CardHeader>
              <ul className="divide-y divide-[var(--pp-border)]">
                {scopedSubjects.map((sub) => {
                  const isActive = selectedSubject?.id === sub.id;
                  return (
                    <li key={sub.id} className="flex items-center justify-between gap-2 py-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSubjectId(sub.id);
                          setActiveSyllabusId(null);
                        }}
                        className={[
                          'min-w-0 flex-1 rounded-[var(--pp-radius-md)] px-2.5 py-1.5 text-left transition-colors',
                          isActive
                            ? 'bg-[var(--pp-accent-subtle)] text-[var(--pp-text-primary)]'
                            : 'hover:bg-[var(--pp-surface-elevated)]',
                        ].join(' ')}
                      >
                        <p className="truncate text-sm font-medium">{sub.subjectName}</p>
                        <p className="text-xs text-[var(--pp-text-muted)] tabular-nums">
                          {sub.subjectCode}
                          {sub.isSampleData ? ' · Development Example' : ''}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${sub.subjectName}`}
                        onClick={() => {
                          setError(null);
                          setBusy(true);
                          void removeSubject(sub.id)
                            .then(() => setNotice(`Removed "${sub.subjectName}".`))
                            .catch((err) => setError(formatAppError(err)))
                            .finally(() => setBusy(false));
                        }}
                        disabled={busy}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-[var(--pp-text-muted)] hover:text-[var(--pp-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </div>

          <div className="space-y-6 lg:col-span-8">
            {selectedSubject && (
              <>
                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>
                        Syllabuses for {selectedSubject.subjectName} ({selectedSubject.subjectCode})
                      </CardTitle>
                      <CardDescription>
                        Syllabuses are validated to match {selectedSubject.board} ·{' '}
                        {selectedSubject.qualification}.
                      </CardDescription>
                    </div>
                  </CardHeader>

                  <form
                    onSubmit={handleCreateSyllabus}
                    className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
                  >
                    <Input
                      label="Syllabus code"
                      placeholder="e.g. SYL-01"
                      value={sylCode}
                      onChange={(e) => setSylCode(e.target.value)}
                      disabled={busy}
                    />
                    <Input
                      label="Version"
                      placeholder="e.g. 2026-2028"
                      value={sylVersion}
                      onChange={(e) => setSylVersion(e.target.value)}
                      disabled={busy}
                    />
                    <Input
                      label="From (optional)"
                      placeholder="2026-01-01"
                      value={sylFrom}
                      onChange={(e) => setSylFrom(e.target.value)}
                      disabled={busy}
                    />
                    <Input
                      label="To (optional)"
                      placeholder="2028-12-31"
                      value={sylTo}
                      onChange={(e) => setSylTo(e.target.value)}
                      disabled={busy}
                    />
                    <Button type="submit" variant="secondary" loading={busy}>
                      Add syllabus
                    </Button>
                  </form>

                  {subjectSyllabuses.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--pp-border)] pt-4">
                      {subjectSyllabuses.map((syl) => {
                        const isSelected = selectedSyllabus?.id === syl.id;
                        return (
                          <div
                            key={syl.id}
                            className={[
                              'inline-flex items-center gap-2 rounded-[var(--pp-radius-md)] border px-3 py-1.5 text-xs',
                              isSelected
                                ? 'border-[var(--pp-accent)] bg-[var(--pp-accent-subtle)] text-[var(--pp-text-primary)]'
                                : 'border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] text-[var(--pp-text-secondary)]',
                            ].join(' ')}
                          >
                            <button
                              type="button"
                              onClick={() => setActiveSyllabusId(syl.id)}
                              className="font-medium hover:text-[var(--pp-text-primary)]"
                            >
                              {syl.syllabusCode} — {syl.syllabusVersion}
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete syllabus ${syl.syllabusCode}`}
                              onClick={() => {
                                setError(null);
                                setBusy(true);
                                void removeSyllabus(syl.id)
                                  .then(() => setNotice(`Removed syllabus "${syl.syllabusCode}".`))
                                  .catch((err) => setError(formatAppError(err)))
                                  .finally(() => setBusy(false));
                              }}
                              className="text-[var(--pp-text-muted)] hover:text-[var(--pp-danger)]"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>

                {selectedSyllabus && (
                  <Card>
                    <CardHeader>
                      <div>
                        <CardTitle>
                          Topic Hierarchy — {selectedSyllabus.syllabusCode} (
                          {selectedSyllabus.syllabusVersion})
                        </CardTitle>
                        <CardDescription>
                          Organise units and nested subtopics using parent/child links.
                        </CardDescription>
                      </div>
                    </CardHeader>

                    <TopicHierarchyEditor
                      subject={selectedSubject}
                      syllabus={selectedSyllabus}
                      topics={topics}
                      onAddTopic={addTopic}
                      onDeleteTopic={removeTopic}
                    />
                  </Card>
                )}
              </>
            )}
          </div>
        </div>
      )}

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

export function SettingsView() {
  const { navigate } = useRouter();
  const { theme, setTheme } = useTheme();
  const { profile } = useAuth();
  const { userSubjects, loading } = useAcademic();
  const [activeTab, setActiveTab] = useState('academic');

  return (
    <div>
      <PageHeader
        title="Settings"
        description="Manage your academic configuration, syllabus metadata, and appearance preferences."
        breadcrumbs={[{ label: 'Account', onClick: () => navigate('/') }, { label: 'Settings' }]}
      />

      <Tabs
        activeId={activeTab}
        onChange={setActiveTab}
        ariaLabel="Settings sections"
        items={[
          {
            id: 'academic',
            label: 'Academic Setup',
            content:
              profile && !loading ? (
                <AcademicSetupPanel
                  key={`${profile.updatedAt}_${userSubjects.length}`}
                  profile={profile}
                  userSubjects={userSubjects}
                />
              ) : (
                <Card>
                  <p className="text-sm text-[var(--pp-text-secondary)]">
                    Loading your academic setup...
                  </p>
                </Card>
              ),
          },
          {
            id: 'metadata',
            label: 'Syllabus & Topics',
            content: (
              <MetadataCataloguePanel defaultQualification={profile?.qualification ?? 'IGCSE'} />
            ),
          },
          {
            id: 'appearance',
            label: 'Appearance',
            content: (
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Theme Preference</CardTitle>
                    <CardDescription>
                      Persisted locally in your browser. PaperPilot defaults to dark navy and slate
                      for extended study sessions.
                    </CardDescription>
                  </div>
                  <Badge variant="neutral">{theme === 'dark' ? 'Dark' : 'Light'}</Badge>
                </CardHeader>

                <div className="flex flex-wrap gap-3">
                  <Button
                    variant={theme === 'dark' ? 'primary' : 'secondary'}
                    leftIcon={<Moon className="h-4 w-4" />}
                    onClick={() => setTheme('dark')}
                    aria-pressed={theme === 'dark'}
                  >
                    Dark theme
                  </Button>
                  <Button
                    variant={theme === 'light' ? 'primary' : 'secondary'}
                    leftIcon={<Sun className="h-4 w-4" />}
                    onClick={() => setTheme('light')}
                    aria-pressed={theme === 'light'}
                  >
                    Light theme
                  </Button>
                </div>
              </Card>
            ),
          },
          {
            id: 'account',
            label: 'Account & Privacy',
            content: (
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Student Account &amp; Data Ownership</CardTitle>
                    <CardDescription>
                      All profiles, subjects, syllabuses, topics, and exam dates are protected by
                      owner-only Firestore security rules. PaperPilot never collects date of birth
                      or exact location.
                    </CardDescription>
                  </div>
                </CardHeader>
                <Button variant="secondary" size="sm" onClick={() => navigate('/profile')}>
                  Open Profile &amp; Session
                </Button>
              </Card>
            ),
          },
        ]}
      />
    </div>
  );
}
