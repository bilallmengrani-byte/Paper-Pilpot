import { useEffect, useState, type ChangeEvent } from 'react';
import {
  RESOURCE_AUTHORISATION_LABELS,
  RESOURCE_AVAILABILITY_LABELS,
  RESOURCE_SOURCE_LABELS,
  RESOURCE_TYPE_LABELS,
  extractUrlHostname,
  formatFileSizeBytes,
  validateSafeExternalUrl,
  type Resource,
  type ResourceCollection,
  type ResourceCollectionItem,
} from '@paperpilot/shared';
import {
  AlertTriangle,
  Bookmark,
  Check,
  ExternalLink,
  FileText,
  FileUp,
  FolderCheck,
  Play,
  Trash2,
} from 'lucide-react';
import {
  PaperViewerDialog,
  type ViewerDocumentItem,
} from '../../components/papers/PaperViewerDialog';
import { Alert, Badge, Button, Dialog } from '../../components/ui';
import { setPendingAttemptLaunch } from '../../lib/examAutosave';
import { getStudentPdfBlob, validateStudentPdfFile } from '../../lib/localFileStore';
import { useRouter } from '../../lib/router';

export interface ResourceDetailDialogProps {
  resource: Resource | null;
  userId: string;
  isBookmarked: boolean;
  isLocallyStored: boolean;
  attemptCount: number;
  collections: ResourceCollection[];
  collectionItems: ResourceCollectionItem[];
  onClose: () => void;
  onToggleBookmark: (resourceId: string) => Promise<void>;
  onMarkAccessed: (resourceId: string) => Promise<void>;
  onToggleCollection: (collectionId: string, resourceId: string, include: boolean) => Promise<void>;
  onAttachLocalPdf: (resource: Resource, file: File) => Promise<void>;
  onDeleteResource: (resourceId: string) => Promise<void>;
}

export function ResourceDetailDialog({
  resource,
  userId,
  isBookmarked,
  isLocallyStored,
  attemptCount,
  collections,
  collectionItems,
  onClose,
  onToggleBookmark,
  onMarkAccessed,
  onToggleCollection,
  onAttachLocalPdf,
  onDeleteResource,
}: ResourceDetailDialogProps) {
  const { navigate } = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);

  useEffect(() => {
    return () => {
      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
      }
    };
  }, [previewObjectUrl]);

  if (!resource) return null;

  const urlCheck =
    resource.storageKind === 'external_link' && resource.externalUrl
      ? validateSafeExternalUrl(resource.externalUrl)
      : null;
  const safeExternalUrl = urlCheck?.ok ? urlCheck.url : null;
  const hostname = extractUrlHostname(resource.externalUrl);

  const memberCollectionIds = new Set(
    collectionItems
      .filter((item) => item.resourceId === resource.id)
      .map((item) => item.collectionId),
  );

  const handleOpenLocalPreview = async () => {
    setError(null);
    const blob = await getStudentPdfBlob(userId, resource.id);
    if (!blob) {
      setError(
        'This local PDF is not stored in this browser yet. Re-attach your file below to preview it.',
      );
      return;
    }
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
    }
    const nextUrl = URL.createObjectURL(blob);
    setPreviewObjectUrl(nextUrl);
    setViewerOpen(true);
    await onMarkAccessed(resource.id);
  };

  const handleReattachFile = async (event: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = event.target.files?.[0];
    if (!file) return;
    const validation = validateStudentPdfFile(file);
    if (!validation.ok) {
      setError(validation.error);
      return;
    }
    setBusy(true);
    try {
      await onAttachLocalPdf(resource, file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to store local PDF.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      await onDeleteResource(resource.id);
      setConfirmDelete(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete resource.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={Boolean(resource)}
      onClose={() => {
        if (previewObjectUrl) {
          URL.revokeObjectURL(previewObjectUrl);
          setPreviewObjectUrl(null);
        }
        setConfirmDelete(false);
        setError(null);
        onClose();
      }}
      title={resource.title}
      description={`${resource.subjectCode} · ${resource.subjectName} · ${RESOURCE_TYPE_LABELS[resource.resourceType]}`}
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div>
            {!confirmDelete ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                leftIcon={<Trash2 className="h-4 w-4 text-[var(--pp-danger)]" />}
                onClick={() => setConfirmDelete(true)}
                disabled={busy}
              >
                Delete
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  loading={busy}
                  onClick={() => void handleDelete()}
                >
                  Confirm delete
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmDelete(false)}
                  disabled={busy}
                >
                  Cancel
                </Button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(resource.resourceType === 'question_paper' ||
              resource.storageKind === 'student_file') && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Play className="h-3.5 w-3.5" />}
                onClick={() => {
                  setPendingAttemptLaunch({
                    paperId: resource.id,
                    paperTitle: resource.title,
                    resourceSource: 'personal_library',
                    storageKind: resource.storageKind,
                    subjectCode: resource.subjectCode,
                    subjectName: resource.subjectName,
                    paperCode: resource.paperCode,
                    externalUrl: resource.externalUrl ?? null,
                    canEmbed: resource.storageKind === 'student_file' && isLocallyStored,
                  });
                  onClose();
                  navigate('/exam-simulator');
                }}
              >
                Start Attempt
              </Button>
            )}
            <Button
              type="button"
              variant={isBookmarked ? 'primary' : 'secondary'}
              size="sm"
              leftIcon={<Bookmark className="h-4 w-4" />}
              disabled={busy}
              onClick={() => void onToggleBookmark(resource.id)}
            >
              {isBookmarked ? 'Bookmarked' : 'Bookmark'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                if (previewObjectUrl) {
                  URL.revokeObjectURL(previewObjectUrl);
                  setPreviewObjectUrl(null);
                }
                onClose();
              }}
            >
              Close
            </Button>
          </div>
        </div>
      }
    >
      <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
        {error && <Alert variant="danger" title="Resource error" description={error} />}

        {/* Clean metadata grid */}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-bg)] p-3.5 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-[var(--pp-text-muted)]">Paper / Ref Code</dt>
            <dd className="mt-0.5 font-mono font-medium text-[var(--pp-text-primary)] tabular-nums">
              {resource.paperCode ?? '—'}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--pp-text-muted)]">Year & Session</dt>
            <dd className="mt-0.5 font-medium text-[var(--pp-text-primary)] tabular-nums">
              {[resource.year, resource.session].filter(Boolean).join(' · ') || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--pp-text-muted)]">Variant / Component</dt>
            <dd className="mt-0.5 font-medium text-[var(--pp-text-primary)] tabular-nums">
              {[resource.variant ? `V${resource.variant}` : null, resource.component ?? null]
                .filter(Boolean)
                .join(' · ') || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--pp-text-muted)]">Source Type</dt>
            <dd className="mt-0.5 font-medium text-[var(--pp-text-primary)]">
              {RESOURCE_SOURCE_LABELS[resource.sourceType]}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--pp-text-muted)]">Authorisation</dt>
            <dd className="mt-0.5 font-medium text-[var(--pp-text-primary)]">
              {RESOURCE_AUTHORISATION_LABELS[resource.authorisationStatus]}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--pp-text-muted)]">Attempt History</dt>
            <dd className="mt-0.5 font-medium text-[var(--pp-text-primary)] tabular-nums">
              {attemptCount > 0 ? `${attemptCount} recorded` : 'Not attempted'}
            </dd>
          </div>
        </dl>

        {resource.isSampleData && (
          <div className="flex items-center gap-2 text-xs text-[var(--pp-warning)]">
            <Badge variant="warning">Original Example</Badge>
            <span>Non-Cambridge sample entry for testing filters and workflows.</span>
          </div>
        )}

        {resource.description && (
          <p className="text-xs leading-relaxed text-[var(--pp-text-secondary)]">
            {resource.description}
          </p>
        )}

        {/* Safe external link vs Private device file section */}
        <div className="space-y-2.5 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] p-3.5">
          {resource.storageKind === 'external_link' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[var(--pp-text-primary)]">
                    External Website Link {hostname ? `(${hostname})` : ''}
                  </p>
                  <p className="text-[11px] text-[var(--pp-text-muted)]">
                    Hosted externally — not stored inside PaperPilot. Opens in a new tab with
                    referrer isolation.
                  </p>
                </div>
                {safeExternalUrl ? (
                  <a
                    href={safeExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => void onMarkAccessed(resource.id)}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[var(--pp-radius-md)] bg-[var(--pp-accent)] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[var(--pp-accent-hover)] whitespace-nowrap"
                  >
                    Open external link
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--pp-danger)]">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Blocked unsafe URL
                  </span>
                )}
              </div>
              {resource.authorisationStatus === 'unverified' && (
                <p className="text-[11px] text-[var(--pp-warning)]">
                  This external link is marked unverified. Confirm source permission before opening.
                </p>
              )}
            </>
          )}

          {resource.storageKind === 'student_file' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[var(--pp-text-primary)]">
                    Private Student PDF ({resource.fileName ?? 'document.pdf'} ·{' '}
                    {formatFileSizeBytes(resource.fileSizeBytes)})
                  </p>
                  <p className="text-[11px] text-[var(--pp-text-muted)]">
                    {isLocallyStored
                      ? 'Stored privately in this browser for your account only.'
                      : 'Metadata synced, but PDF bytes are on another device. Re-attach your local file to view here.'}
                  </p>
                </div>
                {isLocallyStored && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    leftIcon={<FileText className="h-3.5 w-3.5" />}
                    onClick={() => void handleOpenLocalPreview()}
                  >
                    Open PDF Viewer
                  </Button>
                )}
              </div>

              {!isLocallyStored && (
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface)] px-3 py-1.5 text-xs font-medium text-[var(--pp-text-primary)] hover:bg-[var(--pp-bg)]">
                  <FileUp className="h-3.5 w-3.5" />
                  Attach local PDF copy
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    className="sr-only"
                    onChange={(e) => void handleReattachFile(e)}
                  />
                </label>
              )}
            </div>
          )}

          {resource.storageKind === 'metadata_only' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[var(--pp-text-primary)]">
                  Metadata & Study Note Record (
                  {RESOURCE_AVAILABILITY_LABELS[resource.availabilityStatus]})
                </p>
                <p className="text-[11px] text-[var(--pp-text-muted)]">
                  No file attached. You can attach your own private PDF copy at any time.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface)] px-3 py-1.5 text-xs font-medium text-[var(--pp-text-primary)] hover:bg-[var(--pp-bg)]">
                <FileUp className="h-3.5 w-3.5" />
                Attach personal PDF
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="sr-only"
                  onChange={(e) => void handleReattachFile(e)}
                />
              </label>
            </div>
          )}
        </div>

        {/* Personal collections assignment */}
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--pp-text-secondary)]">
            <FolderCheck className="h-3.5 w-3.5" />
            Personal Collections
          </p>
          {collections.length === 0 ? (
            <p className="text-xs text-[var(--pp-text-muted)]">
              Create a personal collection from the Paper Library toolbar to group related papers.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {collections.map((col) => {
                const included = memberCollectionIds.has(col.id);
                return (
                  <button
                    key={col.id}
                    type="button"
                    disabled={busy}
                    aria-pressed={included}
                    onClick={() => void onToggleCollection(col.id, resource.id, !included)}
                    className={[
                      'inline-flex items-center gap-1.5 rounded-[var(--pp-radius-md)] border px-2.5 py-1 text-xs font-medium transition-colors',
                      included
                        ? 'border-[var(--pp-accent)] bg-[var(--pp-accent-subtle)] text-[var(--pp-text-primary)]'
                        : 'border-[var(--pp-border)] bg-[var(--pp-surface)] text-[var(--pp-text-secondary)] hover:text-[var(--pp-text-primary)]',
                    ].join(' ')}
                  >
                    <Check
                      className={`h-3 w-3 ${included ? 'text-[var(--pp-accent)]' : 'opacity-30'}`}
                    />
                    {col.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {previewObjectUrl && (
        <PaperViewerDialog
          open={viewerOpen}
          onClose={() => setViewerOpen(false)}
          contextHeading={`${resource.subjectCode} · ${resource.subjectName}`}
          documents={[
            {
              id: resource.id,
              tabLabel: RESOURCE_TYPE_LABELS[resource.resourceType],
              documentTitle: resource.title,
              subtitle: resource.fileName ?? 'Private Student PDF',
              resourceTypeLabel: RESOURCE_TYPE_LABELS[resource.resourceType],
              sourceName: 'Local Device Storage',
              providerLabel: RESOURCE_SOURCE_LABELS[resource.sourceType],
              accessLabel: RESOURCE_AUTHORISATION_LABELS[resource.authorisationStatus],
              availabilityLabel: RESOURCE_AVAILABILITY_LABELS[resource.availabilityStatus],
              fileFormat: 'pdf',
              canEmbed: true,
              pdfUrl: previewObjectUrl,
              allowDownload: true,
              downloadFileName: resource.fileName ?? 'paper.pdf',
            } satisfies ViewerDocumentItem,
          ]}
          initialDocumentId={resource.id}
        />
      )}
    </Dialog>
  );
}
