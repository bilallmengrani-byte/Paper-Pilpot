import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { validateSafeExternalUrl } from '@paperpilot/shared';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Lock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Alert, Button, Dialog } from '../ui';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ViewerDocumentItem {
  id: string;
  tabLabel: string;
  documentTitle: string;
  subtitle: string;
  resourceTypeLabel: string;
  sourceName: string;
  providerLabel: string;
  accessLabel: string;
  availabilityLabel: string;
  fileFormat: string;
  canEmbed: boolean;
  pdfUrl?: string | null;
  externalUrl?: string | null;
  allowDownload?: boolean;
  downloadFileName?: string;
  notes?: string;
}

export interface PaperViewerDialogProps {
  open: boolean;
  documents: ViewerDocumentItem[];
  initialDocumentId?: string | null;
  contextHeading?: string;
  onClose: () => void;
  onDocumentAccessed?: (documentId: string) => void;
}

const ZOOM_LEVELS = [0.6, 0.75, 0.9, 1.0, 1.25, 1.5, 1.75, 2.0] as const;

export function PaperViewerDialog({
  open,
  documents,
  initialDocumentId,
  contextHeading,
  onClose,
  onDocumentAccessed,
}: PaperViewerDialogProps) {
  const [selectedTabId, setSelectedTabId] = useState<string | null>(null);
  const [pageByDocId, setPageByDocId] = useState<Record<string, number>>({});
  const [zoom, setZoom] = useState<number>(1.0);
  const [draftPageInput, setDraftPageInput] = useState<string | null>(null);
  const [docLoadState, setDocLoadState] = useState<{
    docId: string;
    numPages: number;
    error: string | null;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);

  const resolvedActiveId =
    selectedTabId && documents.some((d) => d.id === selectedTabId)
      ? selectedTabId
      : initialDocumentId && documents.some((d) => d.id === initialDocumentId)
        ? initialDocumentId
        : (documents[0]?.id ?? '');

  const activeDoc = documents.find((d) => d.id === resolvedActiveId) ?? documents[0] ?? null;
  const currentPage = activeDoc ? Math.max(1, pageByDocId[activeDoc.id] ?? 1) : 1;

  const numPages = activeDoc && docLoadState?.docId === activeDoc.id ? docLoadState.numPages : 0;
  const pdfError = activeDoc && docLoadState?.docId === activeDoc.id ? docLoadState.error : null;
  const loadingPdf = Boolean(
    open && activeDoc?.canEmbed && activeDoc.pdfUrl && docLoadState?.docId !== activeDoc.id,
  );

  // Load PDF document when active document changes
  useEffect(() => {
    let cancelled = false;

    const cleanupPdf = () => {
      if (pdfDocRef.current) {
        try {
          void pdfDocRef.current.cleanup();
        } catch {
          // Ignore worker teardown errors
        }
        pdfDocRef.current = null;
      }
    };

    if (!open || !activeDoc || !activeDoc.canEmbed || !activeDoc.pdfUrl) {
      cleanupPdf();
      return () => {
        cancelled = true;
      };
    }

    const targetDocId = activeDoc.id;
    const loadingTask = pdfjsLib.getDocument({
      url: activeDoc.pdfUrl,
      withCredentials: false,
    });

    loadingTask.promise
      .then((loadedDoc) => {
        if (cancelled) {
          void loadedDoc.cleanup();
          return;
        }
        pdfDocRef.current = loadedDoc;
        setDocLoadState({
          docId: targetDocId,
          numPages: loadedDoc.numPages,
          error: null,
        });
        onDocumentAccessed?.(targetDocId);
      })
      .catch(() => {
        if (cancelled) return;
        setDocLoadState({
          docId: targetDocId,
          numPages: 0,
          error:
            'This document could not be loaded inside the inline viewer (the external host may restrict cross-origin embedding). Open it directly via the verified provider link below.',
        });
      });

    return () => {
      cancelled = true;
      void loadingTask.destroy().catch(() => {});
      cleanupPdf();
    };
  }, [open, activeDoc, onDocumentAccessed]);

  // Render active page to canvas
  useEffect(() => {
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    const renderPage = async () => {
      const pdfDoc = pdfDocRef.current;
      const canvas = canvasRef.current;
      if (!open || !pdfDoc || !canvas || numPages === 0 || !activeDoc) return;

      const boundedPage = Math.min(Math.max(1, currentPage), numPages);
      try {
        const page = await pdfDoc.getPage(boundedPage);
        if (cancelled) return;

        const deviceRatio = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
        const viewport = page.getViewport({ scale: zoom * 1.25 });
        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.width = Math.floor(viewport.width * deviceRatio);
        canvas.height = Math.floor(viewport.height * deviceRatio);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        context.setTransform(deviceRatio, 0, 0, deviceRatio, 0, 0);

        renderTask = page.render({
          canvasContext: context,
          viewport,
          canvas,
        });
        await renderTask.promise;
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : '';
        if (!msg.toLowerCase().includes('cancelled')) {
          setDocLoadState({
            docId: activeDoc.id,
            numPages,
            error: 'Unable to render this PDF page inside the viewer.',
          });
        }
      }
    };

    void renderPage();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // Ignore cancellation cleanup
        }
      }
    };
  }, [open, currentPage, zoom, numPages, activeDoc]);

  if (!open || !activeDoc) return null;

  const setActivePage = (nextPage: number) => {
    const clamped = numPages > 0 ? Math.min(Math.max(1, nextPage), numPages) : 1;
    setPageByDocId((prev) => ({ ...prev, [activeDoc.id]: clamped }));
    setDraftPageInput(null);
  };

  const handleStepZoom = (direction: -1 | 1) => {
    const idx = ZOOM_LEVELS.findIndex((z) => Math.abs(z - zoom) < 0.01);
    if (idx === -1) {
      setZoom(1.0);
      return;
    }
    const nextIdx = Math.min(Math.max(0, idx + direction), ZOOM_LEVELS.length - 1);
    setZoom(ZOOM_LEVELS[nextIdx]!);
  };

  const safeExternalUrl =
    activeDoc.externalUrl && validateSafeExternalUrl(activeDoc.externalUrl).ok
      ? validateSafeExternalUrl(activeDoc.externalUrl).url
      : null;

  const canRenderInline = activeDoc.canEmbed && Boolean(activeDoc.pdfUrl) && !pdfError;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={activeDoc.documentTitle}
      description={
        contextHeading ? `${contextHeading} · ${activeDoc.subtitle}` : activeDoc.subtitle
      }
      maxWidthClass="max-w-5xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[var(--pp-text-muted)]">
            {activeDoc.providerLabel} · {activeDoc.sourceName} · {activeDoc.accessLabel}
          </p>
          <div className="flex items-center gap-2">
            {activeDoc.allowDownload && activeDoc.pdfUrl && (
              <a
                href={activeDoc.pdfUrl}
                download={activeDoc.downloadFileName ?? 'paper.pdf'}
                className="inline-flex h-9 items-center gap-1.5 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface)] px-3 text-xs font-medium text-[var(--pp-text-primary)] hover:bg-[var(--pp-surface-elevated)]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Save PDF
              </a>
            )}
            {safeExternalUrl && (
              <a
                href={safeExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onDocumentAccessed?.(activeDoc.id)}
                className="inline-flex h-9 items-center gap-1.5 rounded-[var(--pp-radius-md)] bg-[var(--pp-accent)] px-3.5 text-xs font-medium text-white hover:bg-[var(--pp-accent-hover)]"
              >
                Open at Source
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        {/* Paired document switcher (Question Paper <-> Mark Scheme <-> Examiner Report) */}
        {documents.length > 1 && (
          <div
            role="tablist"
            aria-label="Paired exam documents"
            className="flex flex-wrap gap-1 border-b border-[var(--pp-border)] pb-2"
          >
            {documents.map((docItem) => {
              const selected = docItem.id === activeDoc.id;
              return (
                <button
                  key={docItem.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setSelectedTabId(docItem.id);
                    setDraftPageInput(null);
                  }}
                  className={[
                    'rounded-[var(--pp-radius-md)] px-3 py-1.5 text-xs font-medium transition-colors',
                    selected
                      ? 'bg-[var(--pp-accent)] text-white'
                      : 'border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] text-[var(--pp-text-secondary)] hover:text-[var(--pp-text-primary)]',
                  ].join(' ')}
                >
                  {docItem.tabLabel}
                </button>
              );
            })}
          </div>
        )}

        {/* Viewer Controls Toolbar */}
        {activeDoc.canEmbed && activeDoc.pdfUrl && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-bg)] px-3 py-2">
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={currentPage <= 1 || numPages === 0}
                onClick={() => setActivePage(currentPage - 1)}
                aria-label="Previous page"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const parsed = Number(draftPageInput ?? currentPage);
                  if (Number.isInteger(parsed)) {
                    setActivePage(parsed);
                  }
                }}
                className="flex items-center gap-1.5 text-xs text-[var(--pp-text-secondary)] tabular-nums"
              >
                <span>Page</span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Page number"
                  value={draftPageInput ?? String(currentPage)}
                  onChange={(e) => setDraftPageInput(e.target.value)}
                  onBlur={() => {
                    const parsed = Number(draftPageInput ?? currentPage);
                    if (Number.isInteger(parsed) && numPages > 0) {
                      setActivePage(parsed);
                    } else {
                      setDraftPageInput(null);
                    }
                  }}
                  className="h-7 w-12 rounded-[var(--pp-radius-sm)] border border-[var(--pp-border)] bg-[var(--pp-surface)] px-1.5 text-center text-xs text-[var(--pp-text-primary)]"
                />
                <span>of {numPages || '—'}</span>
              </form>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={numPages === 0 || currentPage >= numPages}
                onClick={() => setActivePage(currentPage + 1)}
                aria-label="Next page"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={zoom <= ZOOM_LEVELS[0]}
                onClick={() => handleStepZoom(-1)}
                aria-label="Zoom out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <button
                type="button"
                onClick={() => setZoom(1.0)}
                className="min-w-[3.25rem] rounded-[var(--pp-radius-sm)] px-2 py-1 text-xs font-medium text-[var(--pp-text-primary)] tabular-nums hover:bg-[var(--pp-surface-elevated)]"
                title="Reset zoom to 100%"
              >
                {Math.round(zoom * 100)}%
              </button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={zoom >= ZOOM_LEVELS[ZOOM_LEVELS.length - 1]!}
                onClick={() => handleStepZoom(1)}
                aria-label="Zoom in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}

        {/* Inline PDF Canvas OR Controlled Provider Fallback */}
        {canRenderInline ? (
          <div className="relative flex max-h-[60vh] min-h-[360px] justify-center overflow-auto rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-bg)] p-4">
            {loadingPdf && (
              <div className="flex flex-col items-center justify-center gap-2 py-16 text-xs text-[var(--pp-text-secondary)]">
                <FileText className="h-6 w-6 text-[var(--pp-accent)]" />
                <span>Rendering PDF pages…</span>
              </div>
            )}
            <canvas
              ref={canvasRef}
              className={loadingPdf ? 'hidden' : 'block rounded bg-white shadow-sm'}
            />
          </div>
        ) : (
          <div className="space-y-3 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-bg)] p-5">
            {pdfError && (
              <Alert variant="warning" title="Inline preview unavailable" description={pdfError} />
            )}
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--pp-radius-md)] bg-[var(--pp-surface-elevated)] text-[var(--pp-text-secondary)]">
                {activeDoc.canEmbed ? (
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Lock className="h-4 w-4" aria-hidden="true" />
                )}
              </div>
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-[var(--pp-text-primary)]">
                  {activeDoc.resourceTypeLabel} · {activeDoc.availabilityLabel}
                </p>
                <p className="text-xs leading-relaxed text-[var(--pp-text-secondary)]">
                  {activeDoc.canEmbed
                    ? 'No embeddable PDF bytes are attached to this record. Use the verified source link below to inspect the document directly on the provider website.'
                    : 'This resource is configured for external provider viewing only. PaperPilot does not scrape or mirror third-party Cambridge PDFs without permission.'}
                </p>
                {activeDoc.notes && (
                  <p className="text-xs text-[var(--pp-text-muted)]">Note: {activeDoc.notes}</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
