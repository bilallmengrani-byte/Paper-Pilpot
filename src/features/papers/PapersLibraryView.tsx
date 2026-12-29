import { useMemo, useState } from 'react';
import {
  DEFAULT_RESOURCE_FILTERS,
  EXAM_SESSIONS,
  RESOURCE_AVAILABILITY_LABELS,
  RESOURCE_TYPES,
  RESOURCE_TYPE_LABELS,
  extractUrlHostname,
  filterAndSortResources,
  formatFileSizeBytes,
  paginateItems,
  validateSafeExternalUrl,
  type Resource,
  type ResourceFilterState,
  type ResourceSortOption,
  type ResourceType,
} from '@paperpilot/shared';
import {
  AlertTriangle,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  FolderOpen,
  HardDrive,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Input,
  PageHeader,
  Select,
  SkeletonTable,
} from '../../components/ui';
import { useAcademic } from '../../lib/academic';
import { useAuth } from '../../lib/auth';
import { useResources } from '../../lib/resources';
import { useRouter } from '../../lib/router';
import { AddResourceDialog } from './AddResourceDialog';
import { CollectionsManagerDialog } from './CollectionsManagerDialog';
import { ImportResourcesDialog } from './ImportResourcesDialog';
import { ResourceDetailDialog } from './ResourceDetailDialog';

const SORT_LABELS: Record<ResourceSortOption, string> = {
  year_desc: 'Newest year first',
  year_asc: 'Oldest year first',
  recent: 'Recently accessed / updated',
  title_asc: 'Title A–Z',
  code_asc: 'Paper code A–Z',
};

export function PapersLibraryView() {
  const { navigate } = useRouter();
  const { user, dbConnected } = useAuth();
  const { subjects } = useAcademic();
  const {
    resources,
    bookmarks,
    collections,
    collectionItems,
    activities,
    attemptedPaperCounts,
    localStoredResourceIds,
    loading,
    error,
    reloadResources,
    addResource,
    attachLocalPdf,
    removeResource,
    toggleBookmark,
    markAccessed,
    addCollection,
    removeCollection,
    toggleCollectionMembership,
    importResourceBundle,
    loadSampleResources,
    clearSampleResources,
  } = useResources();

  const { syllabuses } = useAcademic();

  const [filters, setFilters] = useState<ResourceFilterState>(DEFAULT_RESOURCE_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [collectionsDialogOpen, setCollectionsDialogOpen] = useState(false);
  const [selectedResourceId, setSelectedResourceId] = useState<string | null>(null);
  const [sampleBusy, setSampleBusy] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const bookmarkedIds = useMemo(() => new Set(bookmarks.map((bm) => bm.resourceId)), [bookmarks]);
  const localStoredSet = useMemo(() => new Set(localStoredResourceIds), [localStoredResourceIds]);

  const recentTimestampMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const act of activities) {
      map.set(act.resourceId, act.lastAccessedAt);
    }
    return map;
  }, [activities]);

  const recentResources = useMemo(() => {
    const byId = new Map(resources.map((r) => [r.id, r]));
    return activities
      .map((act) => byId.get(act.resourceId))
      .filter((item): item is Resource => Boolean(item))
      .slice(0, 4);
  }, [activities, resources]);

  const collectionResourceIds = useMemo(() => {
    if (filters.collectionId === 'all') return null;
    return new Set(
      collectionItems
        .filter((ci) => ci.collectionId === filters.collectionId)
        .map((ci) => ci.resourceId),
    );
  }, [filters.collectionId, collectionItems]);

  // Distinct dynamic filter options derived from user's library
  const filterOptions = useMemo(() => {
    const years = new Set<number>();
    const variants = new Set<string>();
    const components = new Set<string>();

    for (const item of resources) {
      if (typeof item.year === 'number') years.add(item.year);
      if (item.variant?.trim()) variants.add(item.variant.trim());
      if (item.component?.trim()) components.add(item.component.trim());
    }

    return {
      years: Array.from(years).sort((a, b) => b - a),
      variants: Array.from(variants).sort((a, b) => a.localeCompare(b)),
      components: Array.from(components).sort((a, b) => a.localeCompare(b)),
    };
  }, [resources]);

  const filteredResources = useMemo(
    () =>
      filterAndSortResources(resources, filters, {
        bookmarkedIds,
        recentTimestampByResourceId: recentTimestampMap,
        collectionResourceIds,
      }),
    [resources, filters, bookmarkedIds, recentTimestampMap, collectionResourceIds],
  );

  const paginated = useMemo(
    () => paginateItems(filteredResources, page, pageSize),
    [filteredResources, page, pageSize],
  );

  const selectedResource = useMemo(
    () => resources.find((r) => r.id === selectedResourceId) ?? null,
    [resources, selectedResourceId],
  );

  const hasSampleResources = useMemo(() => resources.some((r) => r.isSampleData), [resources]);

  const hasActiveFilters =
    filters.search !== '' ||
    filters.viewTab !== 'all' ||
    filters.subjectId !== 'all' ||
    filters.year !== 'all' ||
    filters.session !== 'all' ||
    filters.variant !== 'all' ||
    filters.component !== 'all' ||
    filters.resourceType !== 'all' ||
    filters.collectionId !== 'all';

  const updateFilter = <K extends keyof ResourceFilterState>(
    key: K,
    value: ResourceFilterState[K],
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const resetFilters = () => {
    setFilters(DEFAULT_RESOURCE_FILTERS);
    setPage(1);
  };

  const handleLoadSamples = async () => {
    setActionError(null);
    setFeedbackMessage(null);
    setSampleBusy(true);
    try {
      const result = await loadSampleResources();
      setFeedbackMessage(
        `Loaded ${result.resourcesCreated} original example ${result.resourcesCreated === 1 ? 'resource' : 'resources'} for testing.`,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load example resources.');
    } finally {
      setSampleBusy(false);
    }
  };

  const handleClearSamples = async () => {
    setActionError(null);
    setFeedbackMessage(null);
    setSampleBusy(true);
    try {
      await clearSampleResources();
      setFeedbackMessage('Removed original example resources from your library.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to clear example resources.');
    } finally {
      setSampleBusy(false);
    }
  };

  const renderAvailabilityCell = (item: Resource) => {
    if (item.storageKind === 'external_link') {
      const hostname = extractUrlHostname(item.externalUrl);
      const valid = item.externalUrl ? validateSafeExternalUrl(item.externalUrl).ok : false;
      if (!valid || item.availabilityStatus === 'unavailable') {
        return (
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--pp-danger)]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>Unavailable link</span>
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--pp-text-secondary)]">
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--pp-accent)]" />
          <span className="truncate max-w-[160px]">
            External{hostname ? ` · ${hostname}` : ''}
            {item.authorisationStatus === 'unverified' ? ' (Unverified)' : ''}
          </span>
        </span>
      );
    }

    if (item.storageKind === 'student_file') {
      const storedHere = localStoredSet.has(item.id);
      return (
        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--pp-text-secondary)]">
          <HardDrive
            className={`h-3.5 w-3.5 shrink-0 ${
              storedHere ? 'text-[var(--pp-success)]' : 'text-[var(--pp-warning)]'
            }`}
          />
          <span className="tabular-nums">
            {storedHere
              ? `On device (${formatFileSizeBytes(item.fileSizeBytes)})`
              : 'Attach PDF on this device'}
          </span>
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-[var(--pp-text-muted)]">
        <FileText className="h-3.5 w-3.5 shrink-0" />
        <span>{RESOURCE_AVAILABILITY_LABELS[item.availabilityStatus]}</span>
      </span>
    );
  };

  return (
    <div>
      <PageHeader
        title="Paper Library"
        description="Organise authorised external links, student-owned PDFs, and study notes by subject, session, and component."
        breadcrumbs={[{ label: 'Study' }, { label: 'Papers' }]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Search className="h-4 w-4" />}
              onClick={() => navigate('/repository')}
            >
              Cambridge Repository
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<FolderOpen className="h-4 w-4" />}
              onClick={() => setCollectionsDialogOpen(true)}
            >
              Collections ({collections.length})
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Upload className="h-4 w-4" />}
              onClick={() => setImportDialogOpen(true)}
            >
              Import JSON
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setAddDialogOpen(true)}
            >
              Add resource
            </Button>
          </div>
        }
      />

      <div className="space-y-5">
        {dbConnected === false && (
          <Alert
            variant="warning"
            title="Cloud Firestore appears offline"
            description="Your resource library cannot sync new changes until connectivity is restored."
          />
        )}

        {(error || actionError) && (
          <Alert
            variant="danger"
            title="Unable to complete resource request"
            description={actionError ?? error ?? ''}
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() => {
                  setActionError(null);
                  void reloadResources();
                }}
              >
                Retry
              </Button>
            }
          />
        )}

        {feedbackMessage && (
          <Alert variant="success" title="Library updated" description={feedbackMessage} />
        )}

        {/* Recently accessed quick strip */}
        {recentResources.length > 0 && (
          <section aria-label="Recently accessed resources" className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[var(--pp-text-muted)] uppercase">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Recently accessed
              </h2>
              {filters.viewTab !== 'recent' && (
                <button
                  type="button"
                  onClick={() => updateFilter('viewTab', 'recent')}
                  className="text-xs font-medium text-[var(--pp-accent)] hover:underline"
                >
                  View all recent
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {recentResources.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedResourceId(item.id)}
                  className="flex items-center justify-between gap-2 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface)] px-3 py-2 text-left transition-colors hover:border-[var(--pp-border-strong)] hover:bg-[var(--pp-surface-elevated)]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[var(--pp-text-primary)]">
                      {item.title}
                    </p>
                    <p className="truncate text-[11px] text-[var(--pp-text-muted)] tabular-nums">
                      {item.subjectCode} · {RESOURCE_TYPE_LABELS[item.resourceType]}
                    </p>
                  </div>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--pp-text-muted)]" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* View tabs & Collections bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pp-border)] pb-3">
          <div
            role="tablist"
            aria-label="Library views"
            className="flex items-center gap-1 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface)] p-1"
          >
            {(
              [
                { id: 'all', label: `All Resources (${resources.length})` },
                { id: 'bookmarked', label: `Bookmarked (${bookmarks.length})` },
                { id: 'recent', label: `Recent (${activities.length})` },
              ] as const
            ).map((tab) => {
              const active = filters.viewTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => updateFilter('viewTab', tab.id)}
                  className={[
                    'rounded-[var(--pp-radius-sm)] px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors tabular-nums',
                    active
                      ? 'bg-[var(--pp-accent)] text-white'
                      : 'text-[var(--pp-text-secondary)] hover:text-[var(--pp-text-primary)]',
                  ].join(' ')}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasSampleResources ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                loading={sampleBusy}
                onClick={() => void handleClearSamples()}
              >
                Clear original examples
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                loading={sampleBusy}
                leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                onClick={() => void handleLoadSamples()}
              >
                Load original examples
              </Button>
            )}
          </div>
        </div>

        {/* Search + multi-filter toolbar */}
        <section
          aria-label="Search and filter resources"
          className="space-y-3 rounded-[var(--pp-radius-lg)] border border-[var(--pp-border)] bg-[var(--pp-surface)] p-4"
        >
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Input
                aria-label="Search resources by title or paper code"
                placeholder="Search by title, paper code, subject, or component..."
                leftAdornment={<Search className="h-4 w-4" />}
                value={filters.search}
                onChange={(e) => updateFilter('search', e.target.value)}
              />
            </div>
            <div className="lg:col-span-3">
              <Select
                aria-label="Filter by subject"
                value={filters.subjectId}
                onChange={(e) => updateFilter('subjectId', e.target.value)}
                options={[
                  { value: 'all', label: 'All subjects' },
                  ...subjects.map((s) => ({
                    value: s.id,
                    label: `${s.subjectCode} · ${s.subjectName}`,
                  })),
                ]}
              />
            </div>
            <div className="lg:col-span-2">
              <Select
                aria-label="Filter by personal collection"
                value={filters.collectionId}
                onChange={(e) => updateFilter('collectionId', e.target.value)}
                options={[
                  { value: 'all', label: 'All collections' },
                  ...collections.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </div>
            <div className="lg:col-span-2">
              <Select
                aria-label="Sort resources"
                value={filters.sortBy}
                onChange={(e) => updateFilter('sortBy', e.target.value as ResourceSortOption)}
                options={(Object.keys(SORT_LABELS) as ResourceSortOption[]).map((key) => ({
                  value: key,
                  label: SORT_LABELS[key],
                }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            <Select
              aria-label="Filter by resource type"
              value={filters.resourceType}
              onChange={(e) => updateFilter('resourceType', e.target.value)}
              options={[
                { value: 'all', label: 'All types' },
                ...RESOURCE_TYPES.map((rt: ResourceType) => ({
                  value: rt,
                  label: RESOURCE_TYPE_LABELS[rt],
                })),
              ]}
            />
            <Select
              aria-label="Filter by year"
              value={filters.year}
              onChange={(e) => updateFilter('year', e.target.value)}
              options={[
                { value: 'all', label: 'All years' },
                ...filterOptions.years.map((yr) => ({
                  value: String(yr),
                  label: String(yr),
                })),
              ]}
            />
            <Select
              aria-label="Filter by exam session"
              value={filters.session}
              onChange={(e) => updateFilter('session', e.target.value)}
              options={[
                { value: 'all', label: 'All sessions' },
                ...EXAM_SESSIONS.map((s) => ({ value: s, label: s })),
              ]}
            />
            <Select
              aria-label="Filter by variant"
              value={filters.variant}
              onChange={(e) => updateFilter('variant', e.target.value)}
              options={[
                { value: 'all', label: 'All variants' },
                ...filterOptions.variants.map((v) => ({ value: v, label: `Variant ${v}` })),
              ]}
            />
            <Select
              aria-label="Filter by component"
              value={filters.component}
              onChange={(e) => updateFilter('component', e.target.value)}
              options={[
                { value: 'all', label: 'All components' },
                ...filterOptions.components.map((c) => ({ value: c, label: c })),
              ]}
            />
            <div className="flex items-center">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full"
                disabled={!hasActiveFilters}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={resetFilters}
              >
                Reset filters
              </Button>
            </div>
          </div>
        </section>

        {/* Main Resource Table / Mobile List */}
        {loading ? (
          <SkeletonTable rows={6} />
        ) : resources.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="Your Paper Library is empty"
            description="PaperPilot never scrapes or hosts unauthorised Cambridge PDFs. Add authorised external links, attach private student-owned PDFs stored locally in your browser, or load original non-Cambridge examples."
            actions={
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus className="h-4 w-4" />}
                  onClick={() => setAddDialogOpen(true)}
                >
                  Add resource
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={sampleBusy}
                  leftIcon={<Sparkles className="h-4 w-4" />}
                  onClick={() => void handleLoadSamples()}
                >
                  Load original examples
                </Button>
              </div>
            }
          />
        ) : filteredResources.length === 0 ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="No matching resources found"
            description="No papers or study notes match your current search and filter criteria."
            actions={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={resetFilters}
              >
                Clear all filters
              </Button>
            }
          />
        ) : (
          <>
            {/* Desktop compact data table */}
            <div className="hidden overflow-x-auto rounded-[var(--pp-radius-lg)] border border-[var(--pp-border)] bg-[var(--pp-surface)] md:block">
              <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">Past-paper and revision resource library</caption>
                <thead>
                  <tr className="border-b border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] text-xs font-semibold text-[var(--pp-text-muted)]">
                    <th scope="col" className="px-4 py-2.5">
                      Resource & Subject
                    </th>
                    <th scope="col" className="px-3 py-2.5">
                      Type
                    </th>
                    <th scope="col" className="px-3 py-2.5">
                      Session / Component
                    </th>
                    <th scope="col" className="px-3 py-2.5">
                      Source & Availability
                    </th>
                    <th scope="col" className="px-3 py-2.5">
                      Attempt
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--pp-border)]">
                  {paginated.pageItems.map((item) => {
                    const isBookmarked = bookmarkedIds.has(item.id);
                    const attemptCount = attemptedPaperCounts[item.id] ?? 0;
                    const sessionSummary = [
                      item.year ? String(item.year) : null,
                      item.session ?? null,
                      item.variant ? `V${item.variant}` : null,
                      item.component ?? null,
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    const safeExternal =
                      item.storageKind === 'external_link' && item.externalUrl
                        ? validateSafeExternalUrl(item.externalUrl)
                        : null;

                    return (
                      <tr
                        key={item.id}
                        className="transition-colors hover:bg-[var(--pp-surface-elevated)]/60"
                      >
                        <td className="px-4 py-2.5 align-top">
                          <div className="flex items-start gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedResourceId(item.id)}
                              className="text-left hover:underline"
                            >
                              <span className="block font-medium text-[var(--pp-text-primary)]">
                                {item.title}
                              </span>
                            </button>
                            {item.isSampleData && (
                              <Badge variant="warning" className="shrink-0">
                                Example
                              </Badge>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--pp-text-muted)] tabular-nums">
                            <span className="font-mono text-[var(--pp-accent)]">
                              {item.paperCode ?? item.subjectCode}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span>{item.subjectName}</span>
                            {item.syllabusCode && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span>{item.syllabusCode}</span>
                              </>
                            )}
                          </p>
                        </td>

                        <td className="px-3 py-2.5 align-top text-xs whitespace-nowrap text-[var(--pp-text-secondary)]">
                          {RESOURCE_TYPE_LABELS[item.resourceType]}
                        </td>

                        <td className="px-3 py-2.5 align-top font-mono text-xs whitespace-nowrap text-[var(--pp-text-secondary)] tabular-nums">
                          {sessionSummary || '—'}
                        </td>

                        <td className="px-3 py-2.5 align-top">{renderAvailabilityCell(item)}</td>

                        <td className="px-3 py-2.5 align-top text-xs whitespace-nowrap tabular-nums">
                          {attemptCount > 0 ? (
                            <span className="font-medium text-[var(--pp-success)]">
                              Attempted ({attemptCount})
                            </span>
                          ) : (
                            <span className="text-[var(--pp-text-muted)]">Not attempted</span>
                          )}
                        </td>

                        <td className="px-4 py-2.5 text-right align-top">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              aria-label={
                                isBookmarked
                                  ? `Remove bookmark for ${item.title}`
                                  : `Bookmark ${item.title}`
                              }
                              aria-pressed={isBookmarked}
                              onClick={() => void toggleBookmark(item.id)}
                              className={[
                                'inline-flex h-8 w-8 items-center justify-center rounded-[var(--pp-radius-md)] border transition-colors',
                                isBookmarked
                                  ? 'border-[var(--pp-accent)] bg-[var(--pp-accent-subtle)] text-[var(--pp-accent)]'
                                  : 'border-[var(--pp-border)] bg-[var(--pp-bg)] text-[var(--pp-text-muted)] hover:text-[var(--pp-text-primary)]',
                              ].join(' ')}
                            >
                              <Bookmark
                                className="h-3.5 w-3.5"
                                fill={isBookmarked ? 'currentColor' : 'none'}
                              />
                            </button>

                            {safeExternal?.ok && safeExternal.url && (
                              <a
                                href={safeExternal.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Open external link for ${item.title}`}
                                onClick={() => void markAccessed(item.id)}
                                className="inline-flex h-8 items-center gap-1 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-bg)] px-2.5 text-xs font-medium text-[var(--pp-text-primary)] hover:bg-[var(--pp-surface-elevated)] whitespace-nowrap"
                              >
                                Link
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            )}

                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => setSelectedResourceId(item.id)}
                            >
                              Open
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Responsive compact mobile list */}
            <div className="divide-y divide-[var(--pp-border)] overflow-hidden rounded-[var(--pp-radius-lg)] border border-[var(--pp-border)] bg-[var(--pp-surface)] md:hidden">
              {paginated.pageItems.map((item) => {
                const isBookmarked = bookmarkedIds.has(item.id);
                const attemptCount = attemptedPaperCounts[item.id] ?? 0;

                return (
                  <div key={item.id} className="space-y-2 px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedResourceId(item.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-medium text-[var(--pp-text-primary)]">
                            {item.title}
                          </span>
                          {item.isSampleData && <Badge variant="warning">Example</Badge>}
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--pp-text-muted)] tabular-nums">
                          {item.paperCode ?? item.subjectCode} · {item.subjectName} ·{' '}
                          {RESOURCE_TYPE_LABELS[item.resourceType]}
                          {item.year ? ` · ${item.year}` : ''}
                          {item.session ? ` · ${item.session}` : ''}
                        </p>
                      </button>

                      <button
                        type="button"
                        aria-label={
                          isBookmarked
                            ? `Remove bookmark for ${item.title}`
                            : `Bookmark ${item.title}`
                        }
                        aria-pressed={isBookmarked}
                        onClick={() => void toggleBookmark(item.id)}
                        className={[
                          'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--pp-radius-md)] border',
                          isBookmarked
                            ? 'border-[var(--pp-accent)] bg-[var(--pp-accent-subtle)] text-[var(--pp-accent)]'
                            : 'border-[var(--pp-border)] bg-[var(--pp-bg)] text-[var(--pp-text-muted)]',
                        ].join(' ')}
                      >
                        <Bookmark
                          className="h-4 w-4"
                          fill={isBookmarked ? 'currentColor' : 'none'}
                        />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {renderAvailabilityCell(item)}
                        <span className="text-xs text-[var(--pp-text-muted)] tabular-nums">
                          · {attemptCount > 0 ? `Attempted (${attemptCount})` : 'Not attempted'}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedResourceId(item.id)}
                      >
                        Open
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--pp-radius-lg)] border border-[var(--pp-border)] bg-[var(--pp-surface)] px-4 py-2.5 text-xs text-[var(--pp-text-secondary)]">
              <span className="tabular-nums">
                Showing {paginated.startIndex}–{paginated.endIndex} of {paginated.totalItems}{' '}
                {paginated.totalItems === 1 ? 'resource' : 'resources'}
              </span>

              <div className="flex items-center gap-3">
                <div className="w-28">
                  <Select
                    aria-label="Resources per page"
                    value={String(pageSize)}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                    options={[
                      { value: '10', label: '10 / page' },
                      { value: '25', label: '25 / page' },
                      { value: '50', label: '50 / page' },
                    ]}
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={paginated.currentPage <= 1}
                    aria-label="Previous page"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="px-2 font-mono text-xs tabular-nums">
                    {paginated.currentPage} / {paginated.totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={paginated.currentPage >= paginated.totalPages}
                    aria-label="Next page"
                    onClick={() => setPage((p) => Math.min(paginated.totalPages, p + 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}

        <p className="text-xs text-[var(--pp-text-muted)]">
          PaperPilot is an independent study organiser and is not affiliated with or endorsed by
          Cambridge Assessment International Education. External links open third-party sources;
          student-owned PDFs stay privately in your browser.
        </p>
      </div>

      <AddResourceDialog
        open={addDialogOpen}
        onClose={() => setAddDialogOpen(false)}
        subjects={subjects}
        syllabuses={syllabuses}
        onSubmit={addResource}
        onOpenSettings={() => navigate('/settings')}
      />

      <ImportResourcesDialog
        open={importDialogOpen}
        onClose={() => setImportDialogOpen(false)}
        onImport={importResourceBundle}
      />

      <CollectionsManagerDialog
        open={collectionsDialogOpen}
        onClose={() => setCollectionsDialogOpen(false)}
        collections={collections}
        collectionItems={collectionItems}
        onCreateCollection={addCollection}
        onDeleteCollection={removeCollection}
      />

      <ResourceDetailDialog
        key={selectedResource?.id ?? 'none'}
        resource={selectedResource}
        userId={user?.uid ?? ''}
        isBookmarked={selectedResource ? bookmarkedIds.has(selectedResource.id) : false}
        isLocallyStored={selectedResource ? localStoredSet.has(selectedResource.id) : false}
        attemptCount={selectedResource ? (attemptedPaperCounts[selectedResource.id] ?? 0) : 0}
        collections={collections}
        collectionItems={collectionItems}
        onClose={() => setSelectedResourceId(null)}
        onToggleBookmark={toggleBookmark}
        onMarkAccessed={markAccessed}
        onToggleCollection={toggleCollectionMembership}
        onAttachLocalPdf={attachLocalPdf}
        onDeleteResource={removeResource}
      />
    </div>
  );
}
