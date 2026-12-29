import { useState } from 'react';
import { authorisedResourceBundleSchema } from '@paperpilot/shared';
import { FileCode2, Upload } from 'lucide-react';
import { Alert, Button, Dialog, Textarea } from '../../components/ui';

export interface ImportResourcesDialogProps {
  open: boolean;
  onClose: () => void;
  onImport: (bundle: unknown) => Promise<{ resourcesCreated: number }>;
}

const SAMPLE_BUNDLE = JSON.stringify(
  {
    resources: [
      {
        subjectCode: 'CUSTOM-01',
        qualification: 'IGCSE',
        syllabusCode: 'CODE-01',
        resourceType: 'syllabus',
        title: 'School Authorised Syllabus Outline',
        paperCode: 'CUSTOM-SYL-2026',
        year: 2026,
        session: 'May/Jun',
        externalUrl: 'https://example.edu/authorised-syllabus-outline',
        sourceType: 'authorised_external',
        authorisationStatus: 'authorised',
      },
    ],
  },
  null,
  2,
);

export function ImportResourcesDialog({ open, onClose, onImport }: ImportResourcesDialogProps) {
  const [jsonText, setJsonText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleImport = async () => {
    setError(null);
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(jsonText);
    } catch {
      setError('Invalid JSON syntax. Check quotes, commas, and brackets.');
      return;
    }

    const validated = authorisedResourceBundleSchema.safeParse(parsedJson);
    if (!validated.success) {
      setError(
        validated.error.issues
          .slice(0, 3)
          .map((i) => `${i.path.join('.') || 'resources'}: ${i.message}`)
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
      setError(err instanceof Error ? err.message : 'Unable to import resource metadata.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Import Authorised Resource Metadata"
      description="Batch-import permitted external links and resource metadata into your private library. Subjects must already be configured in your workspace."
      maxWidthClass="max-w-xl"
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
        {error && <Alert variant="danger" title="Import failed" description={error} />}

        <div className="flex items-center justify-between">
          <span className="text-xs text-[var(--pp-text-secondary)]">
            Up to 50 validated records per batch (`https://` / `http://` links only)
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            leftIcon={<FileCode2 className="h-3.5 w-3.5" />}
            onClick={() => setJsonText(SAMPLE_BUNDLE)}
          >
            Insert template
          </Button>
        </div>

        <Textarea
          aria-label="Authorised resource bundle JSON"
          rows={11}
          placeholder={SAMPLE_BUNDLE}
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          className="font-mono text-xs"
        />
      </div>
    </Dialog>
  );
}
