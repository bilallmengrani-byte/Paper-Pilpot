import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  DEFAULT_REPOSITORY_FILTERS,
  EXAM_SESSIONS,
  QUALIFICATIONS,
  QUALIFICATION_LABELS,
  REPOSITORY_ACCESS_LABELS,
  REPOSITORY_AVAILABILITY_LABELS,
  REPOSITORY_PROVIDER_LABELS,
  REPOSITORY_RESOURCE_TYPES,
  REPOSITORY_RESOURCE_TYPE_LABELS,
  SOURCE_ADAPTER_KEYS,
  SOURCE_ADAPTER_REGISTRY,
  SUBJECT_GROUPS,
  validateSafeExternalUrl,
  type CatalogueQualification,
  type CatalogueSubject,
  type CatalogueSyllabus,
  type ExamSession,
  type ExamSessionRecord,
  type PaperComponent,
  type Qualification,
  type RepositoryFilterParams,
  type RepositoryResource,
  type RepositoryResourceType,
  type ResourceSource,
  type SubjectGroup,
} from '@paperpilot/shared';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileSearch,
  FileText,
  FolderOpen,
  Globe,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  PaperViewerDialog,
  type ViewerDocumentItem,
} from '../../components/papers/PaperViewerDialog';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  PageHeader,
  Select,
  SkeletonTable,
  Tabs,
  type TabItem,
} from '../../components/ui';
import { setPendingAttemptLaunch } from '../../lib/examAutosave';
import { formatAppError } from '../../lib/firebase';
import { useRepository } from '../../lib/repository';
import {
  fetchCatalogueQualifications,
  fetchCatalogueSubjects,
  fetchCatalogueSyllabuses,
  fetchExamSessions,
  fetchPairedRepositoryResources,
  fetchPaperComponents,
  fetchResourceSources,
  queryRepositoryResourcesPage,
  seedGenuineCambridgeCatalogue,
} from '../../lib/repositoryService';
import { useRouter } from '../../lib/router';
import { RepositoryAdminPanel } from './RepositoryAdminPanel';

function mapResourceToViewerItem(item: RepositoryResource): ViewerDocumentItem {
  const safeUrl =
    item.sourceUrl && validateSafeExternalUrl(item.sourceUrl).ok
      ? validateSafeExternalUrl(item.sourceUrl).url
      : null;

  const canEmbed =
    Boolean(item.allowEmbed) &&
    item.accessPermission === 'authorised_embed' &&
    item.fileFormat === 'pdf' &&
    Boolean(safeUrl);

  return {
    id: item.id,
    tabLabel: REPOSITORY_RESOURCE_TYPE_LABELS[item.resourceType],
    documentTitle: item.documentTitle,
    subtitle: `${item.qualification} · ${item.subjectCode} ${item.subjectName} · ${item.examSession} ${item.examYear} · Component ${item.componentCode}`,
    resourceTypeLabel: REPOSITORY_RESOURCE_TYPE_LABELS[item.resourceType],
    sourceName: item.sourceName,
    providerLabel: REPOSITORY_PROVIDER_LABELS[item.providerType],
    accessLabel: REPOSITORY_ACCESS_LABELS[item.accessPermission],
    availabilityLabel: REPOSITORY_AVAILABILITY_LABELS[item.availabilityStatus],
    fileFormat: item.fileFormat,
    canEmbed,
    pdfUrl: canEmbed ? safeUrl : null,
    externalUrl: safeUrl,
    allowDownload: false,
    notes: item.notes,
  };
}

export function RepositoryView() {
  const { navigate } = useRouter();
  const { isAdmin } = useRepository();

  const [activeTab, setActiveTab] = useState<'browse' | 'sources' | 'admin'>('browse');
  const [selectedQualification, setSelectedQualification] = useState<Qualification>('IGCSE');
  const [subjectSearch, setSubjectSearch] = useState('');
  const [subjectGroupFilter, setSubjectGroupFilter] = useState<SubjectGroup | 'all'>('all');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);

  const [qualifications, setQualifications] = useState<CatalogueQualification[]>([]);
  const [subjects, setSubjects] = useState<CatalogueSubject[]>([]);
  const [syllabuses, setSyllabuses] = useState<CatalogueSyllabus[]>([]);
  const [sessions, setSessions] = useState<ExamSessionRecord[]>([]);
  const [components, setComponents] = useState<PaperComponent[]>([]);
  const [sources, setSources] = useState<ResourceSource[]>([]);

  const [catalogueLoading, setCatalogueLoading] = useState(true);
  const [catalogueError, setCatalogueError] = useState<string | null>(null);
  const [seedBusy, setSeedBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Server-side filtered & cursor-paginated resources state
  const [filters, setFilters] = useState<RepositoryFilterParams>({
    ...DEFAULT_REPOSITORY_FILTERS,
    qualification: 'IGCSE',
  });
  const [resources, setResources] = useState<RepositoryResource[]>([]);
  const [resourcesLoading, setResourcesLoading] = useState(false);
  const [resourcesError, setResourcesError] = useState<string | null>(null);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [cursorHistory, setCursorHistory] = useState<
    (QueryDocumentSnapshot<DocumentData, DocumentData> | null)[]
  >([null]);

  // Paper Viewer modal state
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerDocuments, setViewerDocuments] = useState<ViewerDocumentItem[]>([]);
  const [viewerInitialDocId, setViewerInitialDocId] = useState<string | null>(null);
  const [viewerContextHeading, setViewerContextHeading] = useState<string>('');
  const [viewerLoadingId, setViewerLoadingId] = useState<string | null>(null);

  const loadCatalogueForQualification = useCallback(
    async (qualification: Qualification) => {
      setCatalogueLoading(true);
      setCatalogueError(null);
      try {
        const [qualsData, subjectsData, sessionsData, sourcesData] = await Promise.all([
          fetchCatalogueQualifications(isAdmin),
          fetchCatalogueSubjects(qualification, isAdmin),
          fetchExamSessions(qualification, isAdmin),
          fetchResourceSources(isAdmin),
        ]);
        setQualifications(qualsData);
        setSubjects(subjectsData);
        setSessions(sessionsData);
        setSources(sourcesData);

        setSelectedSubjectId((prev) => {
          if (prev && subjectsData.some((s) => s.id === prev)) return prev;
          return subjectsData[0]?.id ?? null;
        });
      } catch (err) {
        setCatalogueError(formatAppError(err));
      } finally {
        setCatalogueLoading(false);
      }
    },
    [isAdmin],
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchCatalogueQualifications(isAdmin),
      fetchCatalogueSubjects(selectedQualification, isAdmin),
      fetchExamSessions(selectedQualification, isAdmin),
      fetchResourceSources(isAdmin),
    ])
      .then(([qualsData, subjectsData, sessionsData, sourcesData]) => {
        if (!active) return;
        setQualifications(qualsData);
        setSubjects(subjectsData);
        setSessions(sessionsData);
        setSources(sourcesData);
        setCatalogueError(null);
        setSelectedSubjectId((prev) => {
          if (prev && subjectsData.some((s) => s.id === prev)) return prev;
          return subjectsData[0]?.id ?? null;
        });
        setCatalogueLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setCatalogueError(formatAppError(err));
        setCatalogueLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAdmin, selectedQualification]);

  // Load syllabuses & components when selected subject changes
  useEffect(() => {
    let active = true;
    if (!selectedSubjectId) {
      return () => {
        active = false;
      };
    }

    Promise.all([
      fetchCatalogueSyllabuses(selectedSubjectId, isAdmin),
      fetchPaperComponents(selectedSubjectId, isAdmin),
    ])
      .then(([syls, comps]) => {
        if (!active) return;
        setSyllabuses(syls);
        setComponents(comps);
      })
      .catch((err) => {
        if (!active) return;
        setCatalogueError(formatAppError(err));
      });

    return () => {
      active = false;
    };
  }, [selectedSubjectId, isAdmin]);

  const loadResourcesPage = useCallback(
    async (
      targetFilters: RepositoryFilterParams,
      targetPageIndex: number,
      targetCursors: (QueryDocumentSnapshot<DocumentData, DocumentData> | null)[],
    ) => {
      setResourcesLoading(true);
      setResourcesError(null);
      try {
        const cursor = targetCursors[targetPageIndex] ?? null;
        const result = await queryRepositoryResourcesPage({
          filters: targetFilters,
          cursor,
          isAdmin,
        });
        setResources(result.items);
        setHasNextPage(result.hasNextPage);
        setTotalCount(result.totalCount);
        setPageIndex(targetPageIndex);

        if (result.lastDocSnapshot) {
          setCursorHistory((prev) => {
            const next = [...prev];
            next[targetPageIndex + 1] = result.lastDocSnapshot;
            return next;
          });
        }
      } catch (err) {
        setResourcesError(formatAppError(err));
      } finally {
        setResourcesLoading(false);
      }
    },
    [isAdmin],
  );

  useEffect(() => {
    let active = true;
    queryRepositoryResourcesPage({
      filters,
      cursor: null,
      isAdmin,
    })
      .then((result) => {
        if (!active) return;
        setResources(result.items);
        setHasNextPage(result.hasNextPage);
        setTotalCount(result.totalCount);
        setPageIndex(0);
        setCursorHistory([null, ...(result.lastDocSnapshot ? [result.lastDocSnapshot] : [])]);
        setResourcesError(null);
        setResourcesLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setResourcesError(formatAppError(err));
        setResourcesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filters, isAdmin]);

  const filteredSubjects = useMemo(() => {
    const q = subjectSearch.trim().toLowerCase();
    return subjects.filter((sub) => {
      if (subjectGroupFilter !== 'all' && sub.subjectGroup !== subjectGroupFilter) {
        return false;
      }
      if (!q) return true;
      return (
        sub.subjectCode.toLowerCase().includes(q) ||
        sub.subjectName.toLowerCase().includes(q) ||
        sub.subjectGroup.toLowerCase().includes(q)
      );
    });
  }, [subjects, subjectSearch, subjectGroupFilter]);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) ?? null,
    [subjects, selectedSubjectId],
  );

  const distinctYears = useMemo(() => {
    const years = new Set<number>(sessions.map((s) => s.year));
    return Array.from(years).sort((a, b) => b - a);
  }, [sessions]);

  const distinctPaperNumbers = useMemo(() => {
    const nums = new Set<string>(components.map((c) => c.paperNumber));
    return Array.from(nums).sort((a, b) => a.localeCompare(b));
  }, [components]);

  const distinctVariants = useMemo(() => {
    const vars = new Set<string>(components.map((c) => c.variant));
    return Array.from(vars).sort((a, b) => a.localeCompare(b));
  }, [components]);

  const updateFilter = <K extends keyof RepositoryFilterParams>(
    key: K,
    value: RepositoryFilterParams[K],
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleQualificationSwitch = (qual: Qualification) => {
    setSelectedQualification(qual);
    setSubjectSearch('');
    setSubjectGroupFilter('all');
    setFilters({
      ...DEFAULT_REPOSITORY_FILTERS,
      qualification: qual,
      pageSize: filters.pageSize,
    });
  };

  const handleSelectSubject = (subject: CatalogueSubject) => {
    setSelectedSubjectId(subject.id);
    setFilters((prev) => ({
      ...prev,
      qualification: subject.qualification,
      subjectCode: subject.subjectCode,
      paperNumber: 'all',
      paperVariant: 'all',
    }));
  };

  const handleResetFilters = () => {
    setFilters({
      ...DEFAULT_REPOSITORY_FILTERS,
      qualification: selectedQualification,
      pageSize: filters.pageSize,
    });
  };

  const handleSeedCatalogue = async () => {
    setSeedBusy(true);
    setCatalogueError(null);
    setNotice(null);
    try {
      const counts = await seedGenuineCambridgeCatalogue();
      setNotice(
        `Initialised genuine Cambridge catalogue (${counts.qualifications} qualifications, ${counts.subjects} subjects, ${counts.components} paper components, ${counts.sessions} exam sittings, ${counts.sources} registered sources).`,
      );
      await loadCatalogueForQualification(selectedQualification);
    } catch (err) {
      setCatalogueError(formatAppError(err));
    } finally {
      setSeedBusy(false);
    }
  };

  const handleOpenResourceViewer = async (resource: RepositoryResource) => {
    setViewerLoadingId(resource.id);
    setResourcesError(null);
    try {
      const paired = await fetchPairedRepositoryResources(resource.pairedPaperGroupKey, isAdmin);
      const uniqueById = new Map<string, RepositoryResource>();
      uniqueById.set(resource.id, resource);
      for (const p of paired) {
        uniqueById.set(p.id, p);
      }

      const ordered = Array.from(uniqueById.values()).sort(
        (a, b) =>
          REPOSITORY_RESOURCE_TYPES.indexOf(a.resourceType) -
          REPOSITORY_RESOURCE_TYPES.indexOf(b.resourceType),
      );

      setViewerDocuments(ordered.map(mapResourceToViewerItem));
      setViewerInitialDocId(resource.id);
      setViewerContextHeading(
        `${resource.qualification} · ${resource.subjectCode} ${resource.subjectName} · ${resource.examSession} ${resource.examYear}`,
      );
      setViewerOpen(true);
    } catch (err) {
      setResourcesError(formatAppError(err));
    } finally {
      setViewerLoadingId(null);
    }
  };

  const hasActiveFilters =
    filters.subjectCode !== 'all' ||
    filters.searchQuery.trim() !== '' ||
    filters.examYear !== 'all' ||
    filters.examSession !== 'all' ||
    filters.paperNumber !== 'all' ||
    filters.paperVariant !== 'all' ||
    filters.resourceType !== 'all';

  const browseContent: ReactNode = (
    <div className="space-y-6">
      {/* Qualification Strip */}
      <section
        aria-label="Cambridge qualification selector"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        {QUALIFICATIONS.map((qual) => {
          const qualDoc = qualifications.find((q) => q.qualification === qual);
          const selected = selectedQualification === qual;
          return (
            <button
              key={qual}
              type="button"
              onClick={() => handleQualificationSwitch(qual)}
              className={[
                'rounded-[var(--pp-radius-lg)] border p-4 text-left transition-colors',
                selected
                  ? 'border-[var(--pp-accent)] bg-[var(--pp-accent-subtle)]'
                  : 'border-[var(--pp-border)] bg-[var(--pp-surface)] hover:border-[var(--pp-accent)]/60',
              ].join(' ')}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--pp-text-primary)]">{qual}</span>
                {selected && (
                  <span className="text-[11px] font-medium text-[var(--pp-accent)]">Selected</span>
                )}
              </div>
              <p className="mt-1 text-xs text-[var(--pp-text-secondary)]">
                {qualDoc?.name ?? QUALIFICATION_LABELS[qual]}
              </p>
            </button>
          );
        })}
      </section>

      {catalogueLoading ? (
        <SkeletonTable rows={4} />
      ) : subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title={`No ${selectedQualification} catalogue subjects registered yet`}
          description={
            isAdmin
              ? 'Initialise the genuine Cambridge qualification, subject, syllabus, and component structure from the button below or add subjects manually in the Admin Console.'
              : 'The central Cambridge catalogue has not been populated by an administrator yet. You can still organise your personal links and PDFs inside the Papers library.'
          }
          actions={
            isAdmin ? (
              <Button
                type="button"
                variant="primary"
                loading={seedBusy}
                leftIcon={<Sparkles className="h-4 w-4" />}
                onClick={() => void handleSeedCatalogue()}
              >
                Initialise Genuine Cambridge Catalogue
              </Button>
            ) : (
              <Button type="button" variant="secondary" onClick={() => navigate('/papers')}>
                Open Personal Library
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Subject Browser Sidebar / List */}
          <Card className="lg:col-span-4">
            <CardHeader>
              <div>
                <CardTitle>{selectedQualification} Subjects</CardTitle>
                <CardDescription>
                  Select a subject by genuine syllabus code to inspect components and resources.
                </CardDescription>
              </div>
              <span className="text-xs font-medium text-[var(--pp-text-muted)] tabular-nums">
                {filteredSubjects.length} shown
              </span>
            </CardHeader>

            <div className="space-y-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--pp-text-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={subjectSearch}
                  onChange={(e) => setSubjectSearch(e.target.value)}
                  placeholder="Search code (0478) or subject name…"
                  aria-label="Search Cambridge subjects"
                  className="h-9 w-full rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-bg)] pr-3 pl-9 text-sm text-[var(--pp-text-primary)] placeholder:text-[var(--pp-text-muted)] focus:border-[var(--pp-accent)] focus:outline-none"
                />
              </div>

              <Select
                label="Subject group"
                value={subjectGroupFilter}
                onChange={(e) => setSubjectGroupFilter(e.target.value as SubjectGroup | 'all')}
                options={[
                  { label: 'All subject groups', value: 'all' },
                  ...SUBJECT_GROUPS.map((g) => ({ label: g, value: g })),
                ]}
              />

              <div className="max-h-[380px] space-y-1.5 overflow-y-auto pr-1">
                {filteredSubjects.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--pp-text-muted)]">
                    No subjects match “{subjectSearch}”.
                  </p>
                ) : (
                  filteredSubjects.map((sub) => {
                    const isSelected = sub.id === selectedSubjectId;
                    const isFiltered = filters.subjectCode === sub.subjectCode;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleSelectSubject(sub)}
                        className={[
                          'flex w-full items-center justify-between gap-2 rounded-[var(--pp-radius-md)] border px-3 py-2 text-left transition-colors',
                          isSelected
                            ? 'border-[var(--pp-accent)] bg-[var(--pp-accent-subtle)]'
                            : 'border-[var(--pp-border)] bg-[var(--pp-bg)] hover:border-[var(--pp-accent)]/50',
                        ].join(' ')}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[var(--pp-text-primary)]">
                            {sub.subjectName}
                          </p>
                          <p className="text-[11px] text-[var(--pp-text-muted)]">
                            {sub.subjectGroup}
                            {isFiltered ? ' · Filtered' : ''}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-semibold text-[var(--pp-accent)] tabular-nums">
                          {sub.subjectCode}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </Card>

          {/* Right Column: Selected Subject Info + Components + Server-Paginated Resource Discovery */}
          <div className="space-y-6 lg:col-span-8">
            {selectedSubject && (
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>
                      {selectedSubject.subjectName} ({selectedSubject.subjectCode})
                    </CardTitle>
                    <CardDescription>
                      {QUALIFICATION_LABELS[selectedSubject.qualification]} ·{' '}
                      {selectedSubject.subjectGroup}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedSubject.officialInfoUrl &&
                      validateSafeExternalUrl(selectedSubject.officialInfoUrl).ok && (
                        <a
                          href={selectedSubject.officialInfoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 items-center gap-1.5 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] px-3 text-xs font-medium text-[var(--pp-text-primary)] hover:border-[var(--pp-accent)]"
                        >
                          Official Cambridge Syllabus
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                  </div>
                </CardHeader>

                <div className="space-y-4">
                  {/* Syllabus Cycles */}
                  {syllabuses.length > 0 && (
                    <div className="text-xs text-[var(--pp-text-secondary)]">
                      <span className="font-medium text-[var(--pp-text-primary)]">
                        Syllabus cycles:
                      </span>{' '}
                      {syllabuses
                        .map(
                          (sy) =>
                            `${sy.syllabusCode} (${sy.syllabusVersion}, ${sy.effectiveFromYear}–${sy.effectiveToYear})`,
                        )
                        .join(' · ')}
                    </div>
                  )}

                  {/* Paper Components */}
                  {components.length > 0 && (
                    <div>
                      <p className="mb-2 text-xs font-medium text-[var(--pp-text-secondary)]">
                        Structured paper components (click a component to filter resources):
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {components.map((comp) => {
                          const activeComp =
                            filters.subjectCode === selectedSubject.subjectCode &&
                            filters.paperNumber === comp.paperNumber &&
                            filters.paperVariant === comp.variant;
                          return (
                            <button
                              key={comp.id}
                              type="button"
                              onClick={() =>
                                setFilters((prev) => ({
                                  ...prev,
                                  qualification: selectedSubject.qualification,
                                  subjectCode: selectedSubject.subjectCode,
                                  paperNumber: comp.paperNumber,
                                  paperVariant: comp.variant,
                                }))
                              }
                              className={[
                                'rounded-[var(--pp-radius-md)] border px-3 py-2 text-left transition-colors',
                                activeComp
                                  ? 'border-[var(--pp-accent)] bg-[var(--pp-accent-subtle)]'
                                  : 'border-[var(--pp-border)] bg-[var(--pp-bg)] hover:border-[var(--pp-accent)]/50',
                              ].join(' ')}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-[var(--pp-text-primary)]">
                                  Paper {comp.paperNumber} · {comp.title}
                                </span>
                                <span className="font-mono text-[11px] font-medium text-[var(--pp-accent)] tabular-nums">
                                  {comp.componentCode}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] text-[var(--pp-text-muted)] tabular-nums">
                                {[
                                  comp.assessmentType,
                                  comp.durationMinutes ? `${comp.durationMinutes} min` : null,
                                  comp.totalMarks ? `${comp.totalMarks} marks` : null,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            )}

            {/* Filter & Server-Paginated Resource Discovery */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Available Examination Resources</CardTitle>
                  <CardDescription>
                    Server-filtered verified references across Question Papers, Mark Schemes,
                    Examiner Reports, Grade Thresholds, and Syllabus Guides.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {hasActiveFilters && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                      onClick={handleResetFilters}
                    >
                      All {selectedQualification}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                    onClick={() => void loadResourcesPage(filters, pageIndex, cursorHistory)}
                  >
                    Refresh
                  </Button>
                </div>
              </CardHeader>

              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Input
                    label="Keyword / Paper code"
                    value={filters.searchQuery}
                    onChange={(e) => updateFilter('searchQuery', e.target.value)}
                    placeholder="e.g. 0478, 9709, June, Paper 1"
                  />

                  <Select
                    label="Subject filter"
                    value={filters.subjectCode}
                    onChange={(e) => updateFilter('subjectCode', e.target.value)}
                    options={[
                      { label: `All ${selectedQualification} subjects`, value: 'all' },
                      ...subjects.map((s) => ({
                        label: `${s.subjectCode} · ${s.subjectName}`,
                        value: s.subjectCode,
                      })),
                    ]}
                  />

                  <Select
                    label="Resource type"
                    value={filters.resourceType}
                    onChange={(e) =>
                      updateFilter('resourceType', e.target.value as RepositoryResourceType | 'all')
                    }
                    options={[
                      { label: 'All document types', value: 'all' },
                      ...REPOSITORY_RESOURCE_TYPES.map((rt) => ({
                        label: REPOSITORY_RESOURCE_TYPE_LABELS[rt],
                        value: rt,
                      })),
                    ]}
                  />

                  <Select
                    label="Exam year"
                    value={filters.examYear === 'all' ? 'all' : String(filters.examYear)}
                    onChange={(e) =>
                      updateFilter(
                        'examYear',
                        e.target.value === 'all' ? 'all' : Number(e.target.value),
                      )
                    }
                    options={[
                      { label: 'All years', value: 'all' },
                      ...distinctYears.map((y) => ({ label: String(y), value: String(y) })),
                    ]}
                  />

                  <Select
                    label="Exam session"
                    value={filters.examSession}
                    onChange={(e) =>
                      updateFilter('examSession', e.target.value as ExamSession | 'all')
                    }
                    options={[
                      { label: 'All sessions', value: 'all' },
                      ...EXAM_SESSIONS.map((s) => ({ label: s, value: s })),
                    ]}
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <Select
                      label="Paper"
                      value={filters.paperNumber}
                      onChange={(e) => updateFilter('paperNumber', e.target.value)}
                      options={[
                        { label: 'Any', value: 'all' },
                        ...distinctPaperNumbers.map((p) => ({ label: `P${p}`, value: p })),
                      ]}
                    />
                    <Select
                      label="Variant"
                      value={filters.paperVariant}
                      onChange={(e) => updateFilter('paperVariant', e.target.value)}
                      options={[
                        { label: 'Any', value: 'all' },
                        ...distinctVariants.map((v) => ({ label: `V${v}`, value: v })),
                      ]}
                    />
                  </div>
                </div>

                {resourcesError && (
                  <Alert variant="danger" title="Query error" description={resourcesError} />
                )}

                {resourcesLoading ? (
                  <SkeletonTable rows={5} />
                ) : resources.length === 0 ? (
                  <EmptyState
                    icon={<FileSearch className="h-5 w-5" />}
                    title={
                      hasActiveFilters
                        ? 'No matching repository resources found'
                        : `No verified ${selectedQualification} documents registered yet`
                    }
                    description={
                      hasActiveFilters
                        ? 'Adjust or reset your qualification, subject, sitting, or resource type filters to widen discovery.'
                        : 'PaperPilot does not scrape or mirror unauthorised Cambridge PDFs. Administrators can register official cambridgeinternational.org links or authorised manifest entries in the Admin Console, or you can organise your own PDFs in the Personal Library.'
                    }
                    actions={
                      <div className="flex flex-wrap justify-center gap-2">
                        {hasActiveFilters && (
                          <Button type="button" variant="secondary" onClick={handleResetFilters}>
                            Reset Filters
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="primary"
                          leftIcon={<FolderOpen className="h-4 w-4" />}
                          onClick={() => navigate('/papers')}
                        >
                          Open Personal Library
                        </Button>
                      </div>
                    }
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="overflow-x-auto rounded-[var(--pp-radius-md)] border border-[var(--pp-border)]">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-[var(--pp-border)] bg-[var(--pp-bg)] text-xs font-medium text-[var(--pp-text-muted)]">
                            <th className="px-4 py-2.5">Document</th>
                            <th className="px-4 py-2.5">Sitting &amp; Component</th>
                            <th className="px-4 py-2.5">Source &amp; Access</th>
                            <th className="px-4 py-2.5 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--pp-border)]">
                          {resources.map((item) => {
                            const safeUrl =
                              item.sourceUrl && validateSafeExternalUrl(item.sourceUrl).ok
                                ? validateSafeExternalUrl(item.sourceUrl).url
                                : null;
                            return (
                              <tr
                                key={item.id}
                                className="transition-colors hover:bg-[var(--pp-surface-elevated)]/60"
                              >
                                <td className="px-4 py-3">
                                  <div className="flex items-start gap-2.5">
                                    <FileText
                                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pp-accent)]"
                                      aria-hidden="true"
                                    />
                                    <div className="min-w-0">
                                      <p className="font-medium text-[var(--pp-text-primary)]">
                                        {item.documentTitle}
                                      </p>
                                      <p className="mt-0.5 text-xs text-[var(--pp-text-secondary)]">
                                        <span className="font-mono font-medium tabular-nums">
                                          {item.subjectCode}
                                        </span>{' '}
                                        · {item.subjectName} ·{' '}
                                        {REPOSITORY_RESOURCE_TYPE_LABELS[item.resourceType]}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-xs text-[var(--pp-text-secondary)] tabular-nums">
                                  <p className="font-medium text-[var(--pp-text-primary)]">
                                    {item.examSession} {item.examYear}
                                  </p>
                                  <p className="text-[11px] text-[var(--pp-text-muted)]">
                                    Paper {item.paperNumber} · V{item.paperVariant} ·{' '}
                                    {item.componentCode}
                                  </p>
                                </td>
                                <td className="px-4 py-3 text-xs">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <Badge
                                      variant={
                                        item.providerType === 'official_cambridge'
                                          ? 'accent'
                                          : item.accessPermission === 'restricted_private'
                                            ? 'warning'
                                            : 'neutral'
                                      }
                                    >
                                      {item.sourceName}
                                    </Badge>
                                  </div>
                                  <p className="mt-1 text-[11px] text-[var(--pp-text-muted)]">
                                    {REPOSITORY_AVAILABILITY_LABELS[item.availabilityStatus]} ·{' '}
                                    {REPOSITORY_ACCESS_LABELS[item.accessPermission]}
                                  </p>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    {item.resourceType === 'question_paper' && (
                                      <Button
                                        type="button"
                                        variant="primary"
                                        size="sm"
                                        leftIcon={<Play className="h-3.5 w-3.5" />}
                                        onClick={() => {
                                          setPendingAttemptLaunch({
                                            paperId: item.id,
                                            paperTitle: item.documentTitle,
                                            resourceSource: 'cambridge_repository',
                                            storageKind: item.sourceUrl
                                              ? 'external_link'
                                              : 'metadata_only',
                                            subjectCode: item.subjectCode,
                                            subjectName: item.subjectName,
                                            qualification: item.qualification,
                                            paperCode: item.componentCode,
                                            externalUrl: item.sourceUrl ?? null,
                                            canEmbed:
                                              Boolean(item.allowEmbed) &&
                                              item.accessPermission === 'authorised_embed' &&
                                              item.fileFormat === 'pdf' &&
                                              Boolean(item.sourceUrl),
                                          });
                                          navigate('/exam-simulator');
                                        }}
                                      >
                                        Attempt
                                      </Button>
                                    )}
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      size="sm"
                                      loading={viewerLoadingId === item.id}
                                      onClick={() => void handleOpenResourceViewer(item)}
                                    >
                                      Inspect
                                    </Button>
                                    {safeUrl && (
                                      <a
                                        href={safeUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={`Open ${item.documentTitle} at source`}
                                        className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] text-[var(--pp-text-secondary)] hover:border-[var(--pp-accent)] hover:text-[var(--pp-text-primary)]"
                                      >
                                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                      </a>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Cursor Pagination Footer */}
                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--pp-text-secondary)] tabular-nums">
                      <div className="flex items-center gap-3">
                        <span>
                          Page {pageIndex + 1}
                          {typeof totalCount === 'number'
                            ? ` · ${totalCount} matching record${totalCount === 1 ? '' : 's'}`
                            : ''}
                        </span>
                        <select
                          aria-label="Rows per page"
                          value={filters.pageSize}
                          onChange={(e) => updateFilter('pageSize', Number(e.target.value))}
                          className="h-8 rounded-[var(--pp-radius-sm)] border border-[var(--pp-border)] bg-[var(--pp-bg)] px-2 text-xs text-[var(--pp-text-primary)]"
                        >
                          <option value={10}>10 / page</option>
                          <option value={15}>15 / page</option>
                          <option value={25}>25 / page</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={pageIndex === 0 || resourcesLoading}
                          leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                          onClick={() =>
                            void loadResourcesPage(
                              filters,
                              Math.max(0, pageIndex - 1),
                              cursorHistory,
                            )
                          }
                        >
                          Previous
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={!hasNextPage || resourcesLoading}
                          rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                          onClick={() =>
                            void loadResourcesPage(filters, pageIndex + 1, cursorHistory)
                          }
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );

  const sourcesContent: ReactNode = (
    <div className="space-y-6">
      <Alert
        variant="info"
        title="Source transparency & Cambridge API disclosure"
        description="Cambridge Assessment International Education does not provide a public past-paper API. PaperPilot uses explicit source adapters to curate verified official cambridgeinternational.org syllabus links and authorised partner manifests without scraping or redistributing restricted PDFs."
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {SOURCE_ADAPTER_KEYS.map((key) => {
          const adapter = SOURCE_ADAPTER_REGISTRY[key];
          return (
            <Card key={key}>
              <CardHeader>
                <div>
                  <CardTitle>{adapter.displayName}</CardTitle>
                  <CardDescription>
                    {REPOSITORY_PROVIDER_LABELS[adapter.providerType]}
                  </CardDescription>
                </div>
                <Globe className="h-4 w-4 text-[var(--pp-accent)]" aria-hidden="true" />
              </CardHeader>
              <p className="text-xs leading-relaxed text-[var(--pp-text-secondary)]">
                {adapter.ingestionPolicyNote}
              </p>
              <div className="mt-3 space-y-1 border-t border-[var(--pp-border)] pt-3 text-[11px] text-[var(--pp-text-muted)]">
                <p>Automated scraping: Disabled</p>
                <p>
                  Allowed domains:{' '}
                  {adapter.allowedDomains.length > 0
                    ? adapter.allowedDomains.join(', ')
                    : 'Any verified HTTPS provider URL'}
                </p>
              </div>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Registered Repository Sources</CardTitle>
            <CardDescription>
              Provider attribution, redistribution terms, and availability flags stored in
              Firestore.
            </CardDescription>
          </div>
        </CardHeader>
        {sources.length === 0 ? (
          <EmptyState
            icon={<Globe className="h-5 w-5" />}
            title="No sources registered yet"
            description="Initialise the genuine Cambridge catalogue or register a verified source in the Admin Console."
          />
        ) : (
          <div className="divide-y divide-[var(--pp-border)]">
            {sources.map((src) => (
              <div
                key={src.id}
                className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--pp-text-primary)]">
                      {src.name}
                    </span>
                    <Badge
                      variant={
                        src.availabilityStatus === 'operational'
                          ? 'success'
                          : src.availabilityStatus === 'degraded'
                            ? 'warning'
                            : 'danger'
                      }
                    >
                      {src.availabilityStatus}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--pp-text-secondary)]">{src.attributionText}</p>
                  <p className="text-[11px] text-[var(--pp-text-muted)]">{src.termsSummary}</p>
                </div>
                <div className="text-right text-[11px] text-[var(--pp-text-muted)]">
                  <p>Public API: {src.hasPublicApi ? 'Yes' : 'No (Curated / Manifest)'}</p>
                  <p>
                    Inline Embed: {src.supportsInlineEmbed ? 'Permitted' : 'External link only'}
                  </p>
                  <a
                    href={src.baseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 font-medium text-[var(--pp-accent)] hover:underline"
                  >
                    Visit source
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );

  const tabItems: TabItem[] = [
    { id: 'browse', label: 'Browse Subjects & Papers', content: browseContent },
    { id: 'sources', label: 'Sources & Adapters', content: sourcesContent },
    ...(isAdmin
      ? [
          {
            id: 'admin',
            label: 'Admin Catalogue Console',
            content: (
              <RepositoryAdminPanel
                selectedQualification={selectedQualification}
                qualifications={qualifications}
                subjects={subjects}
                syllabuses={syllabuses}
                sessions={sessions}
                components={components}
                sources={sources}
                onCatalogueMutated={async () => {
                  await loadCatalogueForQualification(selectedQualification);
                  await loadResourcesPage(filters, 0, [null]);
                }}
              />
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cambridge Examination Repository"
        description="Explore verified Cambridge IGCSE, O Level, AS Level, and A Level subjects, paper components, and authorised study resources."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                onClick={() => setActiveTab('admin')}
              >
                Admin Console
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<FolderOpen className="h-3.5 w-3.5" />}
              onClick={() => navigate('/papers')}
            >
              Personal Library
            </Button>
          </div>
        }
      />

      {catalogueError && (
        <Alert variant="danger" title="Repository notice" description={catalogueError} />
      )}
      {notice && <Alert variant="success" title="Catalogue updated" description={notice} />}

      <Tabs
        items={tabItems}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as 'browse' | 'sources' | 'admin')}
        ariaLabel="Cambridge repository sections"
      />

      <PaperViewerDialog
        open={viewerOpen}
        documents={viewerDocuments}
        initialDocumentId={viewerInitialDocId}
        contextHeading={viewerContextHeading}
        onClose={() => setViewerOpen(false)}
      />
    </div>
  );
}
