import { useMemo } from 'react';
import { METADATA_SOURCE_LABELS, type Subject, type Syllabus } from '@paperpilot/shared';
import { Plus } from 'lucide-react';
import { Button, Select } from '../ui';

export interface SyllabusSelectorProps {
  subject: Subject;
  syllabuses: Syllabus[];
  value: string | null;
  onChange: (syllabusId: string | null) => void;
  onAddSyllabusClick?: () => void;
  disabled?: boolean;
  label?: string;
}

export function SyllabusSelector({
  subject,
  syllabuses,
  value,
  onChange,
  onAddSyllabusClick,
  disabled = false,
  label = 'Syllabus version',
}: SyllabusSelectorProps) {
  const validSyllabuses = useMemo(
    () =>
      syllabuses.filter(
        (item) =>
          item.subjectId === subject.id &&
          item.board === subject.board &&
          item.qualification === subject.qualification,
      ),
    [syllabuses, subject],
  );

  const selectedSyllabus = validSyllabuses.find((s) => s.id === value) ?? null;

  const options = [
    {
      label:
        validSyllabuses.length === 0
          ? 'No syllabus versions configured (set later)'
          : 'Not selected yet (configure later)',
      value: '',
    },
    ...validSyllabuses.map((syl) => ({
      label: `${syl.syllabusCode} — ${syl.syllabusVersion}${syl.isSampleData ? ' [Development Example]' : ''}`,
      value: syl.id,
    })),
  ];

  const helperText = selectedSyllabus
    ? `${METADATA_SOURCE_LABELS[selectedSyllabus.sourceType]}${
        selectedSyllabus.effectiveFrom || selectedSyllabus.effectiveTo
          ? ` · Effective ${selectedSyllabus.effectiveFrom ?? '—'} to ${selectedSyllabus.effectiveTo ?? '—'}`
          : ''
      }`
    : validSyllabuses.length === 0
      ? 'No syllabus versions recorded for this subject yet.'
      : 'Select a valid syllabus version for this subject.';

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <div className="flex-1">
        <Select
          label={label}
          value={selectedSyllabus ? selectedSyllabus.id : ''}
          onChange={(e) => onChange(e.target.value ? e.target.value : null)}
          options={options}
          disabled={disabled}
          helperText={helperText}
        />
      </div>
      {onAddSyllabusClick && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          leftIcon={<Plus className="h-3.5 w-3.5" />}
          onClick={onAddSyllabusClick}
          disabled={disabled}
          className="sm:mb-5"
        >
          Add syllabus
        </Button>
      )}
    </div>
  );
}
