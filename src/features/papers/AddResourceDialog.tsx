import { useMemo, useState, type ChangeEvent } from 'react';
import {
  EXAM_SESSIONS,
  RESOURCE_TYPES,
  RESOURCE_TYPE_LABELS,
  createResourceInputSchema,
  formatFileSizeBytes,
  type CreateResourceInput,
  type ExamSession,
  type ResourceAuthorisationStatus,
  type ResourceStorageKind,
  type ResourceType,
  type Subject,
  type Syllabus,
} from '@paperpilot/shared';
import { FileUp, Globe, Link2, Plus } from 'lucide-react';
import { Alert, Button, Dialog, Input, Select, Textarea } from '../../components/ui';
import { validateStudentPdfFile } from '../../lib/localFileStore';

export interface AddResourceDialogProps {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  syllabuses: Syllabus[];
  onSubmit: (input: CreateResourceInput, localFile?: File | null) => Promise<unknown>;
  onOpenSettings: () => void;
}

export function AddResourceDialog({
  open,
  onClose,
  subjects,
  syllabuses,
  onSubmit,
  onOpenSettings,
}: AddResourceDialogProps) {
  const [storageKind, setStorageKind] = useState<ResourceStorageKind>('external_link');
  const [subjectId, setSubjectId] = useState<string>(() => subjects[0]?.id ?? '');
  const [syllabusId, setSyllabusId] = useState<string>('');
  const [resourceType, setResourceType] = useState<ResourceType>('question_paper');
  const [title, setTitle] = useState('');
  const [paperCode, setPaperCode] = useState('');
  const [yearText, setYearText] = useState('');
  const [session, setSession] = useState<'' | ExamSession>('');
  const [variant, setVariant] = useState('');
  const [component, setComponent] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [authorisationStatus, setAuthorisationStatus] =
    useState<ResourceAuthorisationStatus>('authorised');
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveSubjectId = subjects.some((s) => s.id === subjectId)
    ? subjectId
    : (subjects[0]?.id ?? '');

  const availableSyllabuses = useMemo(
    () => syllabuses.filter((sy) => sy.subjectId === effectiveSubjectId),
    [syllabuses, effectiveSubjectId],
  );

  const effectiveSyllabusId = availableSyllabuses.some((sy) => sy.id === syllabusId)
    ? syllabusId
    : '';

  const resetForm = () => {
    setTitle('');
    setPaperCode('');
    setYearText('');
    setSession('');
    setVariant('');
    setComponent('');
    setExternalUrl('');
    setDescription('');
    setSelectedFile(null);
    setError(null);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const validation = validateStudentPdfFile(file);
    if (!validation.ok) {
      setError(validation.error);
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.pdf$/i, ''));
    }
  };

  const handleSave = async () => {
    setError(null);
    if (!effectiveSubjectId) {
      setError('Configure at least one subject in Settings or Onboarding first.');
      return;
    }

    const parsedYear = yearText.trim() ? Number(yearText.trim()) : undefined;
    if (yearText.trim() && (!Number.isInteger(parsedYear) || Number.isNaN(parsedYear))) {
      setError('Year must be a 4-digit integer (for example, 2024).');
      return;
    }

    const candidate = {
      subjectId: effectiveSubjectId,
      syllabusId: effectiveSyllabusId || null,
      resourceType,
      title: title.trim(),
      paperCode: paperCode.trim() || undefined,
      description: description.trim() || undefined,
      year: parsedYear,
      session: session || undefined,
      variant: variant.trim() || undefined,
      component: component.trim() || undefined,
      storageKind,
      externalUrl: storageKind === 'external_link' ? externalUrl.trim() : undefined,
      fileName: storageKind === 'student_file' ? selectedFile?.name : undefined,
      mimeType:
        storageKind === 'student_file' ? selectedFile?.type || 'application/pdf' : undefined,
      fileSizeBytes: storageKind === 'student_file' ? selectedFile?.size : undefined,
      sourceType: storageKind === 'external_link' ? 'authorised_external' : 'user_upload',
      authorisationStatus:
        storageKind === 'external_link'
          ? authorisationStatus
          : ('student_owned' as ResourceAuthorisationStatus),
      availabilityStatus:
        storageKind === 'external_link'
          ? ('available' as const)
          : storageKind === 'student_file'
            ? ('local_device_only' as const)
            : ('unavailable' as const),
      isSampleData: false,
    };

    const validated = createResourceInputSchema.safeParse(candidate);
    if (!validated.success) {
      setError(validated.error.issues[0]?.message ?? 'Please check the resource details.');
      return;
    }

    if (storageKind === 'student_file' && !selectedFile) {
      setError('Choose a local PDF file to store privately in your browser.');
      return;
    }

    setBusy(true);
    try {
      await onSubmit(validated.data, storageKind === 'student_file' ? selectedFile : null);
      resetForm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save resource.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add Study Resource"
      description="Organise authorised external links, private student-owned PDFs, or personal study notes. PaperPilot never mirrors copyrighted papers."
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            loading={busy}
            disabled={subjects.length === 0}
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => void handleSave()}
          >
            Save resource
          </Button>
        </>
      }
    >
      <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
        {subjects.length === 0 && (
          <Alert
            variant="warning"
            title="No subjects configured yet"
            description="Resources must link to one of your configured subjects."
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
              >
                Open Settings
              </Button>
            }
          />
        )}

        {error && <Alert variant="danger" title="Cannot save resource" description={error} />}

        {/* Storage mode segmented selector */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-[var(--pp-text-secondary)]">
            Resource source & storage
          </span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(
              [
                {
                  id: 'external_link',
                  label: 'Authorised External Link',
                  hint: 'Verified https:// URL',
                  icon: <Globe className="h-4 w-4" />,
                },
                {
                  id: 'student_file',
                  label: 'Student-Owned PDF',
                  hint: 'Private on this device',
                  icon: <FileUp className="h-4 w-4" />,
                },
                {
                  id: 'metadata_only',
                  label: 'Metadata / Note',
                  hint: 'Track paper code & syllabus',
                  icon: <Link2 className="h-4 w-4" />,
                },
              ] as const
            ).map((opt) => {
              const active = storageKind === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setStorageKind(opt.id);
                    setError(null);
                  }}
                  className={[
                    'flex items-start gap-2.5 rounded-[var(--pp-radius-md)] border px-3 py-2.5 text-left transition-colors',
                    active
                      ? 'border-[var(--pp-accent)] bg-[var(--pp-accent-subtle)] text-[var(--pp-text-primary)]'
                      : 'border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] text-[var(--pp-text-secondary)] hover:text-[var(--pp-text-primary)]',
                  ].join(' ')}
                >
                  <span className="mt-0.5 shrink-0 text-[var(--pp-accent)]">{opt.icon}</span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[var(--pp-text-primary)]">
                      {opt.label}
                    </span>
                    <span className="block text-[11px] text-[var(--pp-text-muted)]">
                      {opt.hint}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Subject"
            value={effectiveSubjectId}
            onChange={(e) => {
              setSubjectId(e.target.value);
              setSyllabusId('');
            }}
            options={subjects.map((s) => ({
              value: s.id,
              label: `${s.subjectCode} · ${s.subjectName} (${s.qualification})`,
            }))}
            disabled={subjects.length === 0}
          />

          <Select
            label="Syllabus version (optional)"
            value={effectiveSyllabusId}
            onChange={(e) => setSyllabusId(e.target.value)}
            options={[
              { value: '', label: 'None linked' },
              ...availableSyllabuses.map((sy) => ({
                value: sy.id,
                label: `${sy.syllabusCode} · ${sy.syllabusVersion}`,
              })),
            ]}
            disabled={availableSyllabuses.length === 0}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Select
            label="Resource type"
            value={resourceType}
            onChange={(e) => setResourceType(e.target.value as ResourceType)}
            options={RESOURCE_TYPES.map((rt) => ({
              value: rt,
              label: RESOURCE_TYPE_LABELS[rt],
            }))}
          />

          <Input
            label="Paper / Resource code (optional)"
            placeholder="e.g. MY-P2-2024"
            value={paperCode}
            onChange={(e) => setPaperCode(e.target.value)}
          />

          <Input
            label="Year (optional)"
            type="number"
            min={1990}
            max={2040}
            placeholder="2024"
            value={yearText}
            onChange={(e) => setYearText(e.target.value)}
          />
        </div>

        <Input
          label="Title"
          placeholder="e.g. Mathematics Paper 2 Extended — School Practice Copy"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Select
            label="Session (optional)"
            value={session}
            onChange={(e) => setSession(e.target.value as '' | ExamSession)}
            options={[
              { value: '', label: 'Not specified' },
              ...EXAM_SESSIONS.map((s) => ({ value: s, label: s })),
            ]}
          />

          <Input
            label="Variant (optional)"
            placeholder="e.g. 1, 2, 3"
            value={variant}
            onChange={(e) => setVariant(e.target.value)}
          />

          <Input
            label="Component (optional)"
            placeholder="e.g. Paper 2"
            value={component}
            onChange={(e) => setComponent(e.target.value)}
          />
        </div>

        {storageKind === 'external_link' && (
          <div className="space-y-3 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-bg)] p-3">
            <Input
              label="Authorised external URL (https:// or http://)"
              type="url"
              placeholder="https://www.cambridgeinternational.org/..."
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              helperText="Links are strictly validated for safe protocols and open in a sandboxed new tab."
              required
            />
            <Select
              label="Source authorisation status"
              value={authorisationStatus}
              onChange={(e) =>
                setAuthorisationStatus(e.target.value as ResourceAuthorisationStatus)
              }
              options={[
                { value: 'authorised', label: 'Authorised official or school-permitted link' },
                { value: 'student_owned', label: 'Student-owned personal cloud document' },
                { value: 'unverified', label: 'Unverified external reference' },
              ]}
            />
          </div>
        )}

        {storageKind === 'student_file' && (
          <div className="space-y-2 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-bg)] p-3">
            <label className="block text-xs font-medium text-[var(--pp-text-secondary)]">
              Private student PDF file (max 25 MB, stored only on this device)
            </label>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              className="block w-full text-xs text-[var(--pp-text-secondary)] file:mr-3 file:rounded-[var(--pp-radius-md)] file:border file:border-[var(--pp-border)] file:bg-[var(--pp-surface)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--pp-text-primary)] hover:file:bg-[var(--pp-surface-elevated)]"
            />
            {selectedFile && (
              <p className="text-xs text-[var(--pp-text-muted)] tabular-nums">
                Selected: {selectedFile.name} ({formatFileSizeBytes(selectedFile.size)})
              </p>
            )}
          </div>
        )}

        <Textarea
          label="Notes / syllabus coverage summary (optional)"
          rows={2}
          placeholder="Optional study notes or topic reminders for this resource..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
    </Dialog>
  );
}
