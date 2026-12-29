import { useMemo, useState } from 'react';
import {
  METADATA_SOURCE_LABELS,
  type ExamBoard,
  type Qualification,
  type Subject,
} from '@paperpilot/shared';
import { BookOpen, Check, Plus, Search } from 'lucide-react';
import { Badge, Button, EmptyState, Input } from '../ui';

export interface SubjectSelectorProps {
  subjects: Subject[];
  board: ExamBoard;
  qualification: Qualification;
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  mode?: 'single' | 'multi';
  syllabusCountsBySubjectId?: Record<string, number>;
  onAddSubjectClick?: () => void;
  disabled?: boolean;
}

export function SubjectSelector({
  subjects,
  board,
  qualification,
  selectedIds,
  onChange,
  mode = 'multi',
  syllabusCountsBySubjectId = {},
  onAddSubjectClick,
  disabled = false,
}: SubjectSelectorProps) {
  const [search, setSearch] = useState('');

  const scopedSubjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    return subjects.filter((subject) => {
      if (subject.board !== board || subject.qualification !== qualification) {
        return false;
      }
      if (!query) return true;
      return (
        subject.subjectName.toLowerCase().includes(query) ||
        subject.subjectCode.toLowerCase().includes(query)
      );
    });
  }, [subjects, board, qualification, search]);

  const toggleSubject = (subjectId: string) => {
    if (disabled) return;
    if (mode === 'single') {
      onChange(selectedIds.includes(subjectId) ? [] : [subjectId]);
      return;
    }
    if (selectedIds.includes(subjectId)) {
      onChange(selectedIds.filter((id) => id !== subjectId));
    } else {
      onChange([...selectedIds, subjectId]);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1">
          <Input
            aria-label="Search configured subjects"
            placeholder={`Search ${qualification} subjects by name or code...`}
            leftAdornment={<Search className="h-4 w-4" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            disabled={disabled}
          />
        </div>
        {onAddSubjectClick && (
          <Button
            type="button"
            variant="secondary"
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={onAddSubjectClick}
            disabled={disabled}
          >
            Add subject
          </Button>
        )}
      </div>

      {scopedSubjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title={`No ${qualification} subjects configured yet`}
          description={`PaperPilot does not invent Cambridge subject catalogues. Add your own subjects manually, import authorised metadata JSON, or load labelled development examples to test.`}
          actions={
            onAddSubjectClick ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={onAddSubjectClick}
                disabled={disabled}
              >
                Add first subject
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div
          role={mode === 'multi' ? 'group' : 'radiogroup'}
          aria-label={`${board} ${qualification} subjects`}
          className="divide-y divide-[var(--pp-border)] overflow-hidden rounded-[var(--pp-radius-lg)] border border-[var(--pp-border)] bg-[var(--pp-surface)]"
        >
          {scopedSubjects.map((subject) => {
            const isSelected = selectedIds.includes(subject.id);
            const syllabusCount = syllabusCountsBySubjectId[subject.id] ?? 0;

            return (
              <button
                key={subject.id}
                type="button"
                role={mode === 'multi' ? 'checkbox' : 'radio'}
                aria-checked={isSelected}
                disabled={disabled}
                onClick={() => toggleSubject(subject.id)}
                className={[
                  'flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors',
                  isSelected
                    ? 'bg-[var(--pp-accent-subtle)]'
                    : 'hover:bg-[var(--pp-surface-elevated)]',
                  disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
                ].join(' ')}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-medium text-[var(--pp-accent)] tabular-nums">
                      {subject.subjectCode}
                    </span>
                    <span className="truncate text-sm font-medium text-[var(--pp-text-primary)]">
                      {subject.subjectName}
                    </span>
                    {subject.isSampleData && <Badge variant="warning">Development Example</Badge>}
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--pp-text-muted)] tabular-nums">
                    {subject.board} · {subject.qualification} ·{' '}
                    {METADATA_SOURCE_LABELS[subject.sourceType]} · {syllabusCount}{' '}
                    {syllabusCount === 1 ? 'syllabus' : 'syllabuses'}
                  </p>
                </div>

                <span
                  aria-hidden="true"
                  className={[
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors',
                    isSelected
                      ? 'border-[var(--pp-accent)] bg-[var(--pp-accent)] text-white'
                      : 'border-[var(--pp-border)] bg-[var(--pp-bg)] text-transparent',
                  ].join(' ')}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
