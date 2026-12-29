import { useMemo, useState } from 'react';
import {
  type AttemptResourceSource,
  type CreateAttemptInput,
  type Qualification,
  type RepositoryResource,
  type Resource,
  type ResourceStorageKind,
} from '@paperpilot/shared';
import { AlertCircle, BookOpen, Clock, FileText, FolderOpen } from 'lucide-react';
import type { PendingAttemptLaunchTarget } from '../../lib/examAutosave';
import { formatAppError } from '../../lib/firebase';
import { Alert, Button, Dialog, Input, Select, Textarea } from '../../components/ui';

export interface StartAttemptDialogProps {
  open: boolean;
  onClose: () => void;
  personalResources: readonly Resource[];
  localStoredIds: ReadonlySet<string>;
  repositoryResources: readonly RepositoryResource[];
  preselectedTarget?: PendingAttemptLaunchTarget | null;
  onStart: (input: CreateAttemptInput) => Promise<void>;
}

interface SelectablePaperOption {
  id: string;
  source: AttemptResourceSource;
  storageKind: ResourceStorageKind;
  title: string;
  subjectCode: string;
  subjectName?: string;
  qualification?: Qualification;
  paperCode?: string;
  hasLocalPdf: boolean;
  subtitle: string;
}

export function StartAttemptDialog({
  open,
  onClose,
  personalResources,
  localStoredIds,
  repositoryResources,
  preselectedTarget,
  onStart,
}: StartAttemptDialogProps) {
  const [sourceTab, setSourceTab] = useState<AttemptResourceSource>(
    preselectedTarget?.resourceSource ?? 'personal_library',
  );
  const [selectedId, setSelectedId] = useState<string>(preselectedTarget?.paperId ?? '');
  const [searchQuery, setSearchQuery] = useState('');
  const [durationMode, setDurationMode] = useState<'untimed' | 'timed'>(
    preselectedTarget?.defaultDurationMinutes ? 'timed' : 'untimed',
  );
  const [durationMinutes, setDurationMinutes] = useState(
    preselectedTarget?.defaultDurationMinutes
      ? String(preselectedTarget.defaultDurationMinutes)
      : '60',
  );
  const [instructionsNote, setInstructionsNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const personalOptions = useMemo<SelectablePaperOption[]>(() => {
    return personalResources
      .filter((r) => r.resourceType === 'question_paper' || r.storageKind === 'student_file')
      .map((r) => {
        const hasLocal = r.storageKind === 'student_file' && localStoredIds.has(r.id);
        return {
          id: r.id,
          source: 'personal_library',
          storageKind: r.storageKind,
          title: r.title,
          subjectCode: r.subjectCode,
          subjectName: r.subjectName,
          paperCode: r.paperCode,
          hasLocalPdf: hasLocal,
          subtitle: [
            r.subjectCode,
            r.paperCode,
            r.year ? String(r.year) : undefined,
            r.session,
            hasLocal
              ? 'PDF on device'
              : r.storageKind === 'external_link'
                ? 'External link'
                : 'Metadata',
          ]
            .filter(Boolean)
            .join(' · '),
        };
      });
  }, [personalResources, localStoredIds]);

  const repositoryOptions = useMemo<SelectablePaperOption[]>(() => {
    return repositoryResources
      .filter((r) => r.resourceType === 'question_paper')
      .map((r) => ({
        id: r.id,
        source: 'cambridge_repository',
        storageKind: r.sourceUrl ? 'external_link' : 'metadata_only',
        title: r.documentTitle,
        subjectCode: r.subjectCode,
        subjectName: r.subjectName,
        qualification: r.qualification,
        paperCode: r.componentCode,
        hasLocalPdf: false,
        subtitle: [
          r.qualification,
          r.subjectCode,
          r.componentCode,
          `${r.examSession} ${r.examYear}`,
        ]
          .filter(Boolean)
          .join(' · '),
      }));
  }, [repositoryResources]);

  const activeList = useMemo(() => {
    const base = sourceTab === 'personal_library' ? personalOptions : repositoryOptions;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subjectCode.toLowerCase().includes(q) ||
        (item.paperCode ?? '').toLowerCase().includes(q),
    );
  }, [sourceTab, personalOptions, repositoryOptions, searchQuery]);

  const resolvedSelected = useMemo<SelectablePaperOption | null>(() => {
    if (
      preselectedTarget &&
      selectedId === preselectedTarget.paperId &&
      sourceTab === preselectedTarget.resourceSource
    ) {
      return {
        id: preselectedTarget.paperId,
        source: preselectedTarget.resourceSource,
        storageKind: preselectedTarget.storageKind,
        title: preselectedTarget.paperTitle,
        subjectCode: preselectedTarget.subjectCode,
        subjectName: preselectedTarget.subjectName,
        qualification: preselectedTarget.qualification,
        paperCode: preselectedTarget.paperCode,
        hasLocalPdf:
          preselectedTarget.resourceSource === 'personal_library' &&
          localStoredIds.has(preselectedTarget.paperId),
        subtitle: [
          preselectedTarget.qualification,
          preselectedTarget.subjectCode,
          preselectedTarget.paperCode,
        ]
          .filter(Boolean)
          .join(' · '),
      };
    }
    return (
      activeList.find((item) => item.id === selectedId) ??
      (preselectedTarget && preselectedTarget.resourceSource === sourceTab
        ? {
            id: preselectedTarget.paperId,
            source: preselectedTarget.resourceSource,
            storageKind: preselectedTarget.storageKind,
            title: preselectedTarget.paperTitle,
            subjectCode: preselectedTarget.subjectCode,
            subjectName: preselectedTarget.subjectName,
            qualification: preselectedTarget.qualification,
            paperCode: preselectedTarget.paperCode,
            hasLocalPdf:
              preselectedTarget.resourceSource === 'personal_library' &&
              localStoredIds.has(preselectedTarget.paperId),
            subtitle: [
              preselectedTarget.qualification,
              preselectedTarget.subjectCode,
              preselectedTarget.paperCode,
            ]
              .filter(Boolean)
              .join(' · '),
          }
        : null)
    );
  }, [activeList, localStoredIds, preselectedTarget, selectedId, sourceTab]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!resolvedSelected) {
      setError('Select a question paper or student-owned PDF to start your attempt.');
      return;
    }

    let parsedMinutes: number | undefined;
    if (durationMode === 'timed') {
      const num = Number(durationMinutes);
      if (!Number.isInteger(num) || num < 1 || num > 600) {
        setError('Enter a target duration between 1 and 600 minutes.');
        return;
      }
      parsedMinutes = num;
    }

    setSubmitting(true);
    try {
      await onStart({
        paperId: resolvedSelected.id,
        paperTitle: resolvedSelected.title,
        resourceSource: resolvedSelected.source,
        storageKind: resolvedSelected.storageKind,
        subjectCode: resolvedSelected.subjectCode,
        subjectName: resolvedSelected.subjectName,
        qualification: resolvedSelected.qualification,
        paperCode: resolvedSelected.paperCode,
        instructionsNote: instructionsNote.trim() || undefined,
        targetDurationMinutes: parsedMinutes,
      });
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Start exam attempt"
      description="Choose a permitted Cambridge repository paper or a student-owned PDF from your library."
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="start-attempt-form"
            loading={submitting}
            disabled={!resolvedSelected}
          >
            Begin Attempt
          </Button>
        </div>
      }
    >
      <form id="start-attempt-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert variant="danger" title="Could not start attempt" description={error} />}

        <div className="flex items-start gap-2.5 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-bg)] p-3 text-xs text-[var(--pp-text-secondary)]">
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pp-accent)]"
            aria-hidden="true"
          />
          <p>
            PaperPilot uses a document-plus-answer-notes workspace. Questions are not automatically
            extracted from PDFs — you can write overall notes or add your own question reference
            labels (such as Q1, Q1(a), or Section B) while working.
          </p>
        </div>

        {/* Source Switch */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setSourceTab('personal_library');
              setSearchQuery('');
              setError(null);
            }}
            className={[
              'flex items-center justify-center gap-2 rounded-[var(--pp-radius-md)] border px-3 py-2 text-xs font-medium transition-colors',
              sourceTab === 'personal_library'
                ? 'border-[var(--pp-accent)] bg-[var(--pp-accent)]/10 text-[var(--pp-text-primary)]'
                : 'border-[var(--pp-border)] bg-[var(--pp-surface)] text-[var(--pp-text-secondary)] hover:text-[var(--pp-text-primary)]',
            ].join(' ')}
          >
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Personal Library ({personalOptions.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setSourceTab('cambridge_repository');
              setSearchQuery('');
              setError(null);
            }}
            className={[
              'flex items-center justify-center gap-2 rounded-[var(--pp-radius-md)] border px-3 py-2 text-xs font-medium transition-colors',
              sourceTab === 'cambridge_repository'
                ? 'border-[var(--pp-accent)] bg-[var(--pp-accent)]/10 text-[var(--pp-text-primary)]'
                : 'border-[var(--pp-border)] bg-[var(--pp-surface)] text-[var(--pp-text-secondary)] hover:text-[var(--pp-text-primary)]',
            ].join(' ')}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Cambridge Repository ({repositoryOptions.length})
          </button>
        </div>

        {/* Resource Search & Picker */}
        <div className="space-y-2">
          <Input
            label="Filter papers"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, syllabus code, or component…"
          />

          <div className="max-h-48 overflow-y-auto rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-bg)] p-1.5">
            {activeList.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-[var(--pp-text-muted)]">
                {sourceTab === 'personal_library'
                  ? 'No question papers or student-owned PDFs match your filter. Add a PDF or link in Paper Library first.'
                  : 'No question papers in the Cambridge Repository match your filter yet.'}
              </div>
            ) : (
              <ul className="space-y-1">
                {activeList.map((item) => {
                  const isSelected = resolvedSelected?.id === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className={[
                          'flex w-full items-start gap-2.5 rounded-[var(--pp-radius-sm)] px-3 py-2 text-left transition-colors',
                          isSelected
                            ? 'bg-[var(--pp-accent)]/15 text-[var(--pp-text-primary)] ring-1 ring-[var(--pp-accent)]'
                            : 'text-[var(--pp-text-secondary)] hover:bg-[var(--pp-surface-elevated)] hover:text-[var(--pp-text-primary)]',
                        ].join(' ')}
                      >
                        <FileText
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pp-accent)]"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-[var(--pp-text-primary)]">
                            {item.title}
                          </p>
                          <p className="truncate text-[11px] text-[var(--pp-text-muted)]">
                            {item.subtitle}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Timer Mode */}
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Timer mode"
            value={durationMode}
            onChange={(e) => setDurationMode(e.target.value === 'timed' ? 'timed' : 'untimed')}
            options={[
              { value: 'untimed', label: 'Untimed stopwatch (count up)' },
              { value: 'timed', label: 'Timed exam (countdown target)' },
            ]}
          />
          {durationMode === 'timed' ? (
            <Input
              label="Target duration (minutes)"
              type="number"
              min={1}
              max={600}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              placeholder="e.g. 90"
            />
          ) : (
            <div className="flex items-end pb-2 text-xs text-[var(--pp-text-muted)]">
              <Clock className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Elapsed study time is tracked continuously while active.
            </div>
          )}
        </div>

        <Textarea
          label="Personal attempt note (optional)"
          value={instructionsNote}
          onChange={(e) => setInstructionsNote(e.target.value)}
          placeholder="e.g. Closed-book attempt, no calculator for section A."
          rows={2}
          maxLength={500}
        />
      </form>
    </Dialog>
  );
}
