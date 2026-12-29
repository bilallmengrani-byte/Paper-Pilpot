import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { validateSafeExternalUrl } from '@paperpilot/shared';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Lock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Alert, Button } from '../ui';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const ZOOM_LEVELS = [0.6, 0.75, 0.9, 1.0, 1.25, 1.5, 1.75] as const;

export interface PdfCanvasPaneProps {
  documentKey: string;
  title: string;
  pdfUrl?: string | null;
  externalUrl?: string | null;
  canEmbed: boolean;
  emptyReason?: string;
  sourceLabel?: string;
}

/**
 * Inline pdfjs-dist canvas viewer pane designed for split-screen exam attempts.
 * Falls back cleanly to a verified external provider link if embedding is disallowed or blocked by CORS.
 */
export function PdfCanvasPane({
  documentKey,
  title,
  pdfUrl,
  externalUrl,
  canEmbed,
  emptyReason,
  sourceLabel,
}: PdfCanvasPaneProps) {
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1.0);
  const [draftPageInput, setDraftPageInput] = useState<string | null>(null);
  const [loadState, setLoadState] = useState<{
    key: string;
    numPages: number;
    error: string | null;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);

  const activeNumPages = loadState?.key === documentKey ? loadState.numPages : 0;
  const pdfError = loadState?.key === documentKey ? loadState.error : null;
  const loading = Boolean(canEmbed && pdfUrl && loadState?.key !== documentKey);

  useEffect(() => {
    let cancelled = false;

    const cleanupPdf = () => {
      if (pdfDocRef.current) {
        try {
          void pdfDocRef.current.cleanup();
        } catch {
          // Ignore teardown errors
        }
        pdfDocRef.current = null;
      }
    };

    if (!canEmbed || !pdfUrl) {
      cleanupPdf();
      return () => {
        cancelled = true;
      };
    }

    const loadingTask = pdfjsLib.getDocument({
      url: pdfUrl,
      withCredentials: false,
    });

    loadingTask.promise
      .then((loadedDoc) => {
        if (cancelled) {
          void loadedDoc.cleanup();
          return;
        }
        pdfDocRef.current = loadedDoc;
        setLoadState({
          key: documentKey,
          numPages: loadedDoc.numPages,
          error: null,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setLoadState({
          key: documentKey,
          numPages: 0,
          error:
            'This PDF could not be displayed inline (the external provider may block cross-origin embedding). Open it safely in a separate tab using the source link below.',
        });
      });

    return () => {
      cancelled = true;
      void loadingTask.destroy().catch(() => {});
      cleanupPdf();
    };
  }, [documentKey, canEmbed, pdfUrl]);

  useEffect(() => {
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    const renderPage = async () => {
      const pdfDoc = pdfDocRef.current;
      const canvas = canvasRef.current;
      if (!pdfDoc || !canvas || activeNumPages === 0) return;

      const boundedPage = Math.min(Math.max(1, page), activeNumPages);
      try {
        const pdfPage = await pdfDoc.getPage(boundedPage);
        if (cancelled) return;

        const deviceRatio = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
        const viewport = pdfPage.getViewport({ scale: zoom * 1.15 });
        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.width = Math.floor(viewport.width * deviceRatio);
        canvas.height = Math.floor(viewport.height * deviceRatio);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        context.setTransform(deviceRatio, 0, 0, deviceRatio, 0, 0);

        renderTask = pdfPage.render({
          canvasContext: context,
          viewport,
          canvas,
        });
        await renderTask.promise;
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : '';
        if (!msg.toLowerCase().includes('cancelled')) {
          setLoadState({
            key: documentKey,
            numPages: activeNumPages,
            error: 'Unable to render this PDF page inside the workspace.',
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
  }, [documentKey, page, zoom, activeNumPages]);

  const safeExternalUrl =
    externalUrl && validateSafeExternalUrl(externalUrl).ok
      ? validateSafeExternalUrl(externalUrl).url
      : null;

  const showInline = canEmbed && Boolean(pdfUrl) && !pdfError;

  const goToPage = (nextPage: number) => {
    const clamped = activeNumPages > 0 ? Math.min(Math.max(1, nextPage), activeNumPages) : 1;
    setPage(clamped);
    setDraftPageInput(null);
  };

  const stepZoom = (dir: -1 | 1) => {
    const idx = ZOOM_LEVELS.findIndex((z) => Math.abs(z - zoom) < 0.01);
    if (idx === -1) {
      setZoom(1.0);
      return;
    }
    const nextIdx = Math.min(Math.max(0, idx + dir), ZOOM_LEVELS.length - 1);
    setZoom(ZOOM_LEVELS[nextIdx]!);
  };

  if (!showInline) {
    return (
      <div className="flex h-full min-h-[320px] flex-col justify-between gap-4 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface)] p-5">
        <div className="space-y-3">
          {pdfError && (
            <Alert variant="warning" title="Inline preview unavailable" description={pdfError} />
          )}
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--pp-radius-md)] bg-[var(--pp-surface-elevated)] text-[var(--pp-text-secondary)]">
              {canEmbed ? (
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Lock className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1.5">
              <h3 className="text-sm font-semibold text-[var(--pp-text-primary)]">{title}</h3>
              {sourceLabel && (
                <p className="text-xs font-medium text-[var(--pp-text-muted)]">{sourceLabel}</p>
              )}
              <p className="text-xs leading-relaxed text-[var(--pp-text-secondary)]">
                {emptyReason ??
                  'This paper is stored at an external provider or metadata record. PaperPilot does not scrape or mirror third-party Cambridge PDFs. Open the source alongside your answer notes.'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pp-border)] pt-3">
          <span className="text-xs text-[var(--pp-text-muted)]">
            Answer notes stay saved automatically in PaperPilot.
          </span>
          {safeExternalUrl && (
            <a
              href={safeExternalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-[var(--pp-radius-md)] bg-[var(--pp-accent)] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[var(--pp-accent-hover)]"
            >
              Open Paper at Source
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-[380px] flex-col rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-bg)]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pp-border)] bg-[var(--pp-surface)] px-3 py-2">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page <= 1 || activeNumPages === 0}
            onClick={() => goToPage(page - 1)}
            aria-label="Previous PDF page"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = Number(draftPageInput ?? page);
              if (Number.isInteger(parsed)) goToPage(parsed);
            }}
            className="flex items-center gap-1.5 text-xs text-[var(--pp-text-secondary)] tabular-nums"
          >
            <span>Page</span>
            <input
              type="text"
              inputMode="numeric"
              aria-label="PDF page number"
              value={draftPageInput ?? String(page)}
              onChange={(e) => setDraftPageInput(e.target.value)}
              onBlur={() => {
                const parsed = Number(draftPageInput ?? page);
                if (Number.isInteger(parsed) && activeNumPages > 0) {
                  goToPage(parsed);
                } else {
                  setDraftPageInput(null);
                }
              }}
              className="h-7 w-11 rounded-[var(--pp-radius-sm)] border border-[var(--pp-border)] bg-[var(--pp-bg)] px-1 text-center text-xs text-[var(--pp-text-primary)]"
            />
            <span>of {activeNumPages || '—'}</span>
          </form>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={activeNumPages === 0 || page >= activeNumPages}
            onClick={() => goToPage(page + 1)}
            aria-label="Next PDF page"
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
            onClick={() => stepZoom(-1)}
            aria-label="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <button
            type="button"
            onClick={() => setZoom(1.0)}
            className="min-w-[3rem] rounded-[var(--pp-radius-sm)] px-1.5 py-1 text-xs font-medium text-[var(--pp-text-primary)] tabular-nums hover:bg-[var(--pp-surface-elevated)]"
            title="Reset zoom to 100%"
          >
            {Math.round(zoom * 100)}%
          </button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={zoom >= ZOOM_LEVELS[ZOOM_LEVELS.length - 1]!}
            onClick={() => stepZoom(1)}
            aria-label="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          {safeExternalUrl && (
            <a
              href={safeExternalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-1 inline-flex h-8 items-center gap-1 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] px-2 text-xs text-[var(--pp-text-secondary)] hover:bg-[var(--pp-surface-elevated)] hover:text-[var(--pp-text-primary)]"
              title="Open external source in new tab"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      {/* Scrollable Canvas */}
      <div className="flex flex-1 justify-center overflow-auto p-3">
        {loading && (
          <div className="flex flex-col items-center justify-center gap-2 py-20 text-xs text-[var(--pp-text-secondary)]">
            <FileText className="h-6 w-6 text-[var(--pp-accent)]" aria-hidden="true" />
            <span>Loading paper pages…</span>
          </div>
        )}
        <canvas
          ref={canvasRef}
          className={loading ? 'hidden' : 'block rounded bg-white shadow-sm'}
        />
      </div>
    </div>
  );
}
