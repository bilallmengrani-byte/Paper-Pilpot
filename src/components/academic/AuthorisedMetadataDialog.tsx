import { useState } from 'react';
import { authorisedMetadataBundleSchema } from '@paperpilot/shared';
import { FileCode2, Upload } from 'lucide-react';
import { Alert, Button, Dialog, Textarea } from '../ui';

export interface AuthorisedMetadataDialogProps {
  open: boolean;
  onClose: () => void;
  onImport: (
    bundle: unknown,
  ) => Promise<{ subjectsCreated: number; syllabusesCreated: number; topicsCreated: number }>;
}

const TEMPLATE_SNIPPET = JSON.stringify(
  {
    sourceLabel: 'authorised_manual',
    subjects: [
      {
        board: 'Cambridge International',
        qualification: 'IGCSE',
        subjectCode: 'CUSTOM-01',
        subjectName: 'Your Authorised Subject Name',
        syllabuses: [
          {
            syllabusCode: 'CODE-01',
            syllabusVersion: '2026-2028',
            effectiveFrom: '2026-01-01',
            effectiveTo: '2028-12-31',
            topics: [
              {
                key: 'unit_1',
                parentKey: null,
                title: '1. Main Topic',
                description: 'Top-level syllabus unit',
                displayOrder: 1,
              },
              {
                key: 'subtopic_1_1',
                parentKey: 'unit_1',
                title: '1.1 Child Subtopic',
                displayOrder: 2,
              },
            ],
          },
        ],
      },
    ],
  },
  null,
  2,
);

export function AuthorisedMetadataDialog({
  open,
  onClose,
  onImport,
}: AuthorisedMetadataDialogProps) {
  const [jsonText, setJsonText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleImport = async () => {
    setError(null);
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(jsonText);
    } catch {
      setError('Invalid JSON syntax. Check commas, quotes, and brackets.');
      return;
    }

    const validated = authorisedMetadataBundleSchema.safeParse(parsedJson);
    if (!validated.success) {
      setError(
        validated.error.issues
          .slice(0, 3)
          .map((i) => `${i.path.join('.') || 'bundle'}: ${i.message}`)
          .join(' '),
      );
      return;
    }

    setBusy(true);
    try {
      await onImport(validated.data);
      setJsonText('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to import metadata bundle.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Import Authorised Syllabus Metadata"
      description="Paste permitted or school-authorised subject, syllabus, and parent/child topic JSON. All board/subject/topic relationships are validated before saving."
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            loading={busy}
            leftIcon={<Upload className="h-4 w-4" />}
            onClick={() => void handleImport()}
          >
            Validate & Import
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {error && <Alert variant="danger" title="Import validation failed" description={error} />}

        <div className="flex items-center justify-between">
          <span className="text-xs text-[var(--pp-text-secondary)]">
            Expected JSON schema (`subjects → syllabuses → topics`)
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            leftIcon={<FileCode2 className="h-3.5 w-3.5" />}
            onClick={() => setJsonText(TEMPLATE_SNIPPET)}
          >
            Insert template
          </Button>
        </div>

        <Textarea
          aria-label="Authorised syllabus metadata JSON"
          rows={11}
          placeholder={TEMPLATE_SNIPPET}
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          className="font-mono text-xs"
        />
      </div>
    </Dialog>
  );
}
