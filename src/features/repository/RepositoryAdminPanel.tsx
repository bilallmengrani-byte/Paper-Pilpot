import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  EXAM_SESSIONS,
  QUALIFICATIONS,
  REPOSITORY_ACCESS_LABELS,
  REPOSITORY_ACCESS_PERMISSIONS,
  REPOSITORY_AVAILABILITY_LABELS,
  REPOSITORY_AVAILABILITY_STATUSES,
  REPOSITORY_FILE_FORMATS,
  REPOSITORY_PROVIDER_LABELS,
  REPOSITORY_PROVIDER_TYPES,
  REPOSITORY_RESOURCE_TYPES,
  REPOSITORY_RESOURCE_TYPE_LABELS,
  SOURCE_ADAPTER_KEYS,
  SOURCE_ADAPTER_REGISTRY,
  SUBJECT_GROUPS,
  type AdminDocument,
  type CatalogueQualification,
  type CatalogueSubject,
  type CatalogueSyllabus,
  type ExamSession,
  type ExamSessionRecord,
  type PaperComponent,
  type Qualification,
  type RepositoryAccessPermission,
  type RepositoryAvailabilityStatus,
  type RepositoryFileFormat,
  type RepositoryProviderType,
  type RepositoryResourceType,
  type ResourceSource,
  type SourceAdapterKey,
  type SubjectGroup,
} from '@paperpilot/shared';
import { FilePlus2, Plus, Shield, Sparkles, Trash2, Upload } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  Input,
  Select,
} from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { formatAppError } from '../../lib/firebase';
import {
  createCatalogueSubject,
  createCatalogueSyllabus,
  createExamSession,
  createPaperComponent,
  createRepositoryResource,
  createResourceSource,
  fetchAdminsRoster,
  grantAdminAccess,
  ingestManifestViaAdapter,
  revokeAdminAccess,
  seedGenuineCambridgeCatalogue,
  toggleCatalogueSubjectActive,
} from '../../lib/repositoryService';

export interface RepositoryAdminPanelProps {
  selectedQualification: Qualification;
  qualifications: CatalogueQualification[];
  subjects: CatalogueSubject[];
  syllabuses: CatalogueSyllabus[];
  sessions: ExamSessionRecord[];
  components: PaperComponent[];
  sources: ResourceSource[];
  onCatalogueMutated: () => Promise<void>;
}

const SAMPLE_MANIFEST_JSON = JSON.stringify(
  {
    adapterKey: 'cambridge_official',
    resources: [
      {
        qualification: 'IGCSE',
        subjectCode: '0478',
        syllabusCode: '0478',
        examYear: 2026,
        examSession: 'May/Jun',
        paperNumber: '1',
        paperVariant: '0',
        componentCode: '11',
        resourceType: 'syllabus_guide',
        documentTitle: 'Cambridge IGCSE Computer Science 0478 Syllabus Overview',
        sourceUrl:
          'https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-igcse-computer-science-0478/',
        allowEmbed: false,
        accessPermission: 'external_redirect',
        availabilityStatus: 'external_only',
        fileFormat: 'external_page',
        notes: 'Official Cambridge syllabus reference page.',
      },
    ],
  },
  null,
  2,
);

export function RepositoryAdminPanel({
  selectedQualification,
  qualifications,
  subjects,
  syllabuses,
  sessions,
  components,
  sources,
  onCatalogueMutated,
}: RepositoryAdminPanelProps) {
  const { user } = useAuth();
  const [section, setSection] = useState<'resource' | 'catalogue' | 'sources' | 'admins'>(
    'resource',
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Register Resource form state
  const [resSubjectId, setResSubjectId] = useState('');
  const [resSyllabusId, setResSyllabusId] = useState('');
  const [resSessionId, setResSessionId] = useState('');
  const [resComponentId, setResComponentId] = useState('');
  const [resPaperNumber, setResPaperNumber] = useState('1');
  const [resVariant, setResVariant] = useState('1');
  const [resComponentCode, setResComponentCode] = useState('11');
  const [resType, setResType] = useState<RepositoryResourceType>('syllabus_guide');
  const [resTitle, setResTitle] = useState('');
  const [resSourceId, setResSourceId] = useState('');
  const [resUrl, setResUrl] = useState('');
  const [resAccess, setResAccess] = useState<RepositoryAccessPermission>('external_redirect');
  const [resAvailability, setResAvailability] =
    useState<RepositoryAvailabilityStatus>('external_only');
  const [resFormat, setResFormat] = useState<RepositoryFileFormat>('pdf');
  const [resAllowEmbed, setResAllowEmbed] = useState(false);
  const [resNotes, setResNotes] = useState('');

  // Manifest Dialog state
  const [manifestOpen, setManifestOpen] = useState(false);
  const [manifestAdapterKey, setManifestAdapterKey] =
    useState<SourceAdapterKey>('cambridge_official');
  const [manifestSourceId, setManifestSourceId] = useState('');
  const [manifestJson, setManifestJson] = useState(SAMPLE_MANIFEST_JSON);

  // Catalogue Add forms
  const [newSubCode, setNewSubCode] = useState('');
  const [newSubName, setNewSubName] = useState('');
  const [newSubGroup, setNewSubGroup] = useState<SubjectGroup>('Sciences');
  const [newSubInfoUrl, setNewSubInfoUrl] = useState('');

  const [newSylSubjectId, setNewSylSubjectId] = useState('');
  const [newSylCode, setNewSylCode] = useState('');
  const [newSylVersion, setNewSylVersion] = useState('2026-2028');
  const [newSylFrom, setNewSylFrom] = useState('2026');
  const [newSylTo, setNewSylTo] = useState('2028');

  const [newSesYear, setNewSesYear] = useState('2026');
  const [newSesSeries, setNewSesSeries] = useState<ExamSession>('May/Jun');

  const [newCompSubjectId, setNewCompSubjectId] = useState('');
  const [newCompPaper, setNewCompPaper] = useState('1');
  const [newCompVariant, setNewCompVariant] = useState('1');
  const [newCompCode, setNewCompCode] = useState('11');
  const [newCompTitle, setNewCompTitle] = useState('');
  const [newCompType, setNewCompType] = useState('Written');
  const [newCompDuration, setNewCompDuration] = useState('105');
  const [newCompMarks, setNewCompMarks] = useState('75');

  // New Source form
  const [newSrcName, setNewSrcName] = useState('');
  const [newSrcProvider, setNewSrcProvider] =
    useState<RepositoryProviderType>('authorised_partner');
  const [newSrcAdapter, setNewSrcAdapter] = useState<SourceAdapterKey>('authorised_manifest');
  const [newSrcUrl, setNewSrcUrl] = useState('');
  const [newSrcAttr, setNewSrcAttr] = useState('');
  const [newSrcTerms, setNewSrcTerms] = useState('');
  const [newSrcEmbed, setNewSrcEmbed] = useState(false);

  // Admins roster
  const [admins, setAdmins] = useState<(AdminDocument & { id: string })[]>([]);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');

  const effectiveResSubjectId = subjects.some((s) => s.id === resSubjectId)
    ? resSubjectId
    : (subjects[0]?.id ?? '');
  const effectiveResSessionId = sessions.some((s) => s.id === resSessionId)
    ? resSessionId
    : (sessions[0]?.id ?? '');
  const effectiveResSourceId = sources.some((s) => s.id === resSourceId)
    ? resSourceId
    : (sources[0]?.id ?? '');
  const effectiveManifestSourceId = sources.some((s) => s.id === manifestSourceId)
    ? manifestSourceId
    : (sources[0]?.id ?? '');
  const effectiveNewSylSubjectId = subjects.some((s) => s.id === newSylSubjectId)
    ? newSylSubjectId
    : (subjects[0]?.id ?? '');
  const effectiveNewCompSubjectId = subjects.some((s) => s.id === newCompSubjectId)
    ? newCompSubjectId
    : (subjects[0]?.id ?? '');

  useEffect(() => {
    if (section !== 'admins') return;
    void fetchAdminsRoster()
      .then(setAdmins)
      .catch((err) => setError(formatAppError(err)));
  }, [section]);

  const activeQualDoc = useMemo(
    () => qualifications.find((q) => q.qualification === selectedQualification),
    [qualifications, selectedQualification],
  );

  const selectedSource = useMemo(
    () => sources.find((s) => s.id === effectiveResSourceId),
    [sources, effectiveResSourceId],
  );

  const handleSeedCatalogue = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const counts = await seedGenuineCambridgeCatalogue();
      setNotice(
        `Seeded ${counts.qualifications} qualifications, ${counts.subjects} subjects, ${counts.syllabuses} syllabuses, ${counts.components} paper components, ${counts.sessions} exam sittings, and ${counts.sources} registered sources.`,
      );
      await onCatalogueMutated();
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateResource = async (event: FormEvent) => {
    event.preventDefault();
    if (!user || !activeQualDoc) return;
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const subject = subjects.find((s) => s.id === effectiveResSubjectId);
      const syllabus = resSyllabusId ? syllabuses.find((s) => s.id === resSyllabusId) : undefined;
      const session = sessions.find((s) => s.id === effectiveResSessionId);
      const component = resComponentId
        ? components.find((c) => c.id === resComponentId)
        : undefined;
      const source = sources.find((s) => s.id === effectiveResSourceId);

      await createRepositoryResource({
        adminUid: user.uid,
        input: {
          board: activeQualDoc.board,
          qualificationId: activeQualDoc.id,
          qualification: activeQualDoc.qualification,
          subjectId: effectiveResSubjectId,
          syllabusId: resSyllabusId || undefined,
          sessionId: effectiveResSessionId,
          componentId: resComponentId || undefined,
          paperNumber: resPaperNumber,
          paperVariant: resVariant,
          componentCode: resComponentCode,
          resourceType: resType,
          documentTitle: resTitle,
          sourceId: effectiveResSourceId,
          sourceUrl: resUrl.trim() || undefined,
          allowEmbed: Boolean(resAllowEmbed && source?.supportsInlineEmbed),
          accessPermission: resAccess,
          availabilityStatus: resAvailability,
          fileFormat: resFormat,
          notes: resNotes.trim() || undefined,
        },
        qualification: activeQualDoc,
        subject,
        syllabus,
        session,
        component,
        source,
      });
      setTitleReset();
      setNotice('Verified resource registered in the central Cambridge repository.');
      await onCatalogueMutated();
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  const setTitleReset = () => {
    setResTitle('');
    setResUrl('');
    setResNotes('');
  };

  const handleIngestManifest = async () => {
    if (!user) return;
    const source = sources.find((s) => s.id === effectiveManifestSourceId);
    if (!source) {
      setError('Select an active registered resource source for manifest ingestion.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await ingestManifestViaAdapter({
        adminUid: user.uid,
        adapterKey: manifestAdapterKey,
        source,
        rawJson: manifestJson,
        qualifications,
        subjects,
        syllabuses,
        sessions,
        components,
      });
      setManifestOpen(false);
      setNotice(
        `Adapter ingestion finished: ${result.createdCount} created, ${result.skippedDuplicates} duplicate(s) skipped.`,
      );
      await onCatalogueMutated();
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAddSubject = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeQualDoc) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createCatalogueSubject({
        qualificationId: activeQualDoc.id,
        board: activeQualDoc.board,
        qualification: activeQualDoc.qualification,
        subjectCode: newSubCode,
        subjectName: newSubName,
        subjectGroup: newSubGroup,
        officialInfoUrl: newSubInfoUrl.trim() || undefined,
        isActive: true,
      });
      setNewSubCode('');
      setNewSubName('');
      setNewSubInfoUrl('');
      setNotice(`Subject added under ${selectedQualification}.`);
      await onCatalogueMutated();
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAddSyllabus = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeQualDoc) return;
    const sub = subjects.find((s) => s.id === effectiveNewSylSubjectId);
    if (!sub) {
      setError('Select a subject first.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createCatalogueSyllabus({
        qualificationId: activeQualDoc.id,
        subjectId: sub.id,
        board: activeQualDoc.board,
        qualification: activeQualDoc.qualification,
        subjectCode: sub.subjectCode,
        syllabusCode: newSylCode || sub.subjectCode,
        syllabusVersion: newSylVersion,
        effectiveFromYear: Number(newSylFrom),
        effectiveToYear: Number(newSylTo),
        isActive: true,
      });
      setNewSylCode('');
      setNotice(`Syllabus version added for ${sub.subjectCode}.`);
      await onCatalogueMutated();
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAddSession = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeQualDoc) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createExamSession({
        board: activeQualDoc.board,
        qualificationId: activeQualDoc.id,
        qualification: activeQualDoc.qualification,
        year: Number(newSesYear),
        session: newSesSeries,
        isActive: true,
      });
      setNotice(
        `Exam session ${newSesSeries} ${newSesYear} registered for ${selectedQualification}.`,
      );
      await onCatalogueMutated();
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAddComponent = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeQualDoc) return;
    const sub = subjects.find((s) => s.id === effectiveNewCompSubjectId);
    if (!sub) {
      setError('Select a subject for the new component.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createPaperComponent({
        qualificationId: activeQualDoc.id,
        subjectId: sub.id,
        subjectCode: sub.subjectCode,
        paperNumber: newCompPaper,
        variant: newCompVariant,
        componentCode: newCompCode,
        title: newCompTitle,
        assessmentType: newCompType,
        durationMinutes: newCompDuration ? Number(newCompDuration) : undefined,
        totalMarks: newCompMarks ? Number(newCompMarks) : undefined,
        isActive: true,
      });
      setNewCompTitle('');
      setNotice(`Component ${newCompCode} registered for ${sub.subjectCode}.`);
      await onCatalogueMutated();
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAddSource = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createResourceSource({
        name: newSrcName,
        providerType: newSrcProvider,
        adapterKey: newSrcAdapter,
        baseUrl: newSrcUrl,
        attributionText: newSrcAttr,
        termsSummary: newSrcTerms,
        supportsInlineEmbed: newSrcEmbed,
        hasPublicApi: false,
        redistributionPermitted: false,
        availabilityStatus: 'operational',
        isActive: true,
      });
      setNewSrcName('');
      setNewSrcUrl('');
      setNewSrcAttr('');
      setNewSrcTerms('');
      setNotice('Resource source registered.');
      await onCatalogueMutated();
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGrantAdmin = async (event: FormEvent) => {
    event.preventDefault();
    if (!user) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await grantAdminAccess({
        targetUid: newAdminUid,
        label: newAdminLabel,
        grantedByUid: user.uid,
      });
      setNewAdminUid('');
      setNewAdminLabel('');
      setAdmins(await fetchAdminsRoster());
      setNotice('Administrator access granted.');
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeAdmin = async (uid: string) => {
    setBusy(true);
    setError(null);
    try {
      await revokeAdminAccess(uid);
      setAdmins(await fetchAdminsRoster());
      setNotice('Administrator access revoked.');
    } catch (err) {
      setError(formatAppError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && <Alert variant="danger" title="Admin operation failed" description={error} />}
      {notice && <Alert variant="success" title="Updated" description={notice} />}

      {/* Top Admin Control Strip */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Central Catalogue Maintenance ({selectedQualification})</CardTitle>
            <CardDescription>
              Only verified PaperPilot administrators can mutate central qualifications, subjects,
              sessions, components, sources, or repository entries.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Upload className="h-3.5 w-3.5" />}
              disabled={busy || sources.length === 0}
              onClick={() => setManifestOpen(true)}
            >
              Ingest Manifest JSON
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={busy}
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
              onClick={() => void handleSeedCatalogue()}
            >
              Sync Genuine Cambridge Catalogue
            </Button>
          </div>
        </CardHeader>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'resource', label: 'Register Resource' },
              { id: 'catalogue', label: 'Subjects, Syllabuses & Components' },
              { id: 'sources', label: 'Sources Registry' },
              { id: 'admins', label: 'Admin Access' },
            ] as const
          ).map((tab) => (
            <Button
              key={tab.id}
              type="button"
              variant={section === tab.id ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setSection(tab.id)}
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </Card>

      {section === 'resource' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Register Examination Resource ({selectedQualification})</CardTitle>
              <CardDescription>
                Enforces unique sitting/component deduplication, verified HTTPS URLs, and official
                cambridgeinternational.org domain verification for Official Cambridge items.
              </CardDescription>
            </div>
          </CardHeader>

          {!activeQualDoc ||
          subjects.length === 0 ||
          sessions.length === 0 ||
          sources.length === 0 ? (
            <Alert
              variant="warning"
              title="Catalogue setup needed first"
              description="Click Sync Genuine Cambridge Catalogue above to initialise qualifications, subjects, sittings, and source definitions before registering examination resources."
            />
          ) : (
            <form onSubmit={(e) => void handleCreateResource(e)} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Select
                  label="Subject"
                  value={effectiveResSubjectId}
                  onChange={(e) => setResSubjectId(e.target.value)}
                  options={subjects.map((s) => ({
                    label: `${s.subjectCode} · ${s.subjectName}`,
                    value: s.id,
                  }))}
                />

                <Select
                  label="Examination sitting"
                  value={effectiveResSessionId}
                  onChange={(e) => setResSessionId(e.target.value)}
                  options={sessions.map((se) => ({
                    label: `${se.label} (${se.sessionCode})`,
                    value: se.id,
                  }))}
                />

                <Select
                  label="Paper component (optional preset)"
                  value={resComponentId}
                  onChange={(e) => {
                    const cid = e.target.value;
                    setResComponentId(cid);
                    const found = components.find((c) => c.id === cid);
                    if (found) {
                      setResPaperNumber(found.paperNumber);
                      setResVariant(found.variant);
                      setResComponentCode(found.componentCode);
                    }
                  }}
                  options={[
                    { label: 'Custom / Manual entry', value: '' },
                    ...components.map((c) => ({
                      label: `P${c.paperNumber} (${c.componentCode}) · ${c.title}`,
                      value: c.id,
                    })),
                  ]}
                />

                <Input
                  label="Paper number"
                  value={resPaperNumber}
                  onChange={(e) => setResPaperNumber(e.target.value)}
                  required
                />
                <Input
                  label="Variant"
                  value={resVariant}
                  onChange={(e) => setResVariant(e.target.value)}
                  required
                />
                <Input
                  label="Component code"
                  value={resComponentCode}
                  onChange={(e) => setResComponentCode(e.target.value)}
                  required
                />

                <Select
                  label="Resource type"
                  value={resType}
                  onChange={(e) => setResType(e.target.value as RepositoryResourceType)}
                  options={REPOSITORY_RESOURCE_TYPES.map((rt) => ({
                    label: REPOSITORY_RESOURCE_TYPE_LABELS[rt],
                    value: rt,
                  }))}
                />

                <Select
                  label="Source provider"
                  value={effectiveResSourceId}
                  onChange={(e) => {
                    setResSourceId(e.target.value);
                    const nextSrc = sources.find((s) => s.id === e.target.value);
                    if (!nextSrc?.supportsInlineEmbed) {
                      setResAllowEmbed(false);
                    }
                  }}
                  options={sources.map((src) => ({
                    label: `${src.name} (${REPOSITORY_PROVIDER_LABELS[src.providerType]})`,
                    value: src.id,
                  }))}
                />

                <Select
                  label="Syllabus cycle (optional)"
                  value={resSyllabusId}
                  onChange={(e) => setResSyllabusId(e.target.value)}
                  options={[
                    { label: 'Default syllabus code', value: '' },
                    ...syllabuses.map((sy) => ({
                      label: `${sy.syllabusCode} (${sy.syllabusVersion})`,
                      value: sy.id,
                    })),
                  ]}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="Document title"
                  value={resTitle}
                  onChange={(e) => setResTitle(e.target.value)}
                  placeholder="e.g. Cambridge IGCSE Computer Science 0478 Specimen Paper 1"
                  required
                />
                <Input
                  label="Source URL (https://)"
                  value={resUrl}
                  onChange={(e) => setResUrl(e.target.value)}
                  placeholder="https://www.cambridgeinternational.org/..."
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Select
                  label="Access permission"
                  value={resAccess}
                  onChange={(e) => setResAccess(e.target.value as RepositoryAccessPermission)}
                  options={REPOSITORY_ACCESS_PERMISSIONS.map((ap) => ({
                    label: REPOSITORY_ACCESS_LABELS[ap],
                    value: ap,
                  }))}
                />
                <Select
                  label="Availability status"
                  value={resAvailability}
                  onChange={(e) =>
                    setResAvailability(e.target.value as RepositoryAvailabilityStatus)
                  }
                  options={REPOSITORY_AVAILABILITY_STATUSES.map((av) => ({
                    label: REPOSITORY_AVAILABILITY_LABELS[av],
                    value: av,
                  }))}
                />
                <Select
                  label="File format"
                  value={resFormat}
                  onChange={(e) => setResFormat(e.target.value as RepositoryFileFormat)}
                  options={REPOSITORY_FILE_FORMATS.map((fmt) => ({
                    label: fmt.toUpperCase(),
                    value: fmt,
                  }))}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-[var(--pp-text-secondary)]">
                  <input
                    type="checkbox"
                    checked={resAllowEmbed}
                    disabled={!selectedSource?.supportsInlineEmbed}
                    onChange={(e) => setResAllowEmbed(e.target.checked)}
                    className="h-4 w-4 accent-[var(--pp-accent)]"
                  />
                  <span>
                    Allow inline PDF viewer{' '}
                    {!selectedSource?.supportsInlineEmbed &&
                      '(disabled: selected source permits external linking only)'}
                  </span>
                </label>

                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={busy}
                  leftIcon={<FilePlus2 className="h-4 w-4" />}
                >
                  Register Resource
                </Button>
              </div>
            </form>
          )}
        </Card>
      )}

      {section === 'catalogue' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Add {selectedQualification} Subject</CardTitle>
                <CardDescription>
                  Extend the central Cambridge subject list without editing code.
                </CardDescription>
              </div>
            </CardHeader>
            <form onSubmit={(e) => void handleAddSubject(e)} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Syllabus code"
                  value={newSubCode}
                  onChange={(e) => setNewSubCode(e.target.value)}
                  placeholder="e.g. 0478"
                  required
                />
                <Select
                  label="Subject group"
                  value={newSubGroup}
                  onChange={(e) => setNewSubGroup(e.target.value as SubjectGroup)}
                  options={SUBJECT_GROUPS.map((g) => ({ label: g, value: g }))}
                />
              </div>
              <Input
                label="Official subject name"
                value={newSubName}
                onChange={(e) => setNewSubName(e.target.value)}
                placeholder="e.g. Computer Science"
                required
              />
              <Input
                label="Official Cambridge page URL (optional)"
                value={newSubInfoUrl}
                onChange={(e) => setNewSubInfoUrl(e.target.value)}
                placeholder="https://www.cambridgeinternational.org/..."
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={busy}
                leftIcon={<Plus className="h-3.5 w-3.5" />}
              >
                Save Subject
              </Button>
            </form>

            {subjects.length > 0 && (
              <div className="mt-4 max-h-56 divide-y divide-[var(--pp-border)] overflow-y-auto border-t border-[var(--pp-border)] pt-2">
                {subjects.map((sub) => (
                  <div key={sub.id} className="flex items-center justify-between py-2 text-xs">
                    <span>
                      <strong className="font-mono">{sub.subjectCode}</strong> · {sub.subjectName}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await toggleCatalogueSubjectActive(sub.id, !sub.isActive);
                          await onCatalogueMutated();
                        } catch (err) {
                          setError(formatAppError(err));
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="text-xs font-medium text-[var(--pp-accent)] hover:underline"
                    >
                      {sub.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Add Syllabus Cycle</CardTitle>
                  <CardDescription>Attach syllabus effective years to a subject.</CardDescription>
                </div>
              </CardHeader>
              <form onSubmit={(e) => void handleAddSyllabus(e)} className="space-y-3">
                <Select
                  label="Subject"
                  value={effectiveNewSylSubjectId}
                  onChange={(e) => setNewSylSubjectId(e.target.value)}
                  options={subjects.map((s) => ({
                    label: `${s.subjectCode} · ${s.subjectName}`,
                    value: s.id,
                  }))}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Syllabus code"
                    value={newSylCode}
                    onChange={(e) => setNewSylCode(e.target.value)}
                    placeholder="e.g. 0478"
                  />
                  <Input
                    label="Version label"
                    value={newSylVersion}
                    onChange={(e) => setNewSylVersion(e.target.value)}
                    required
                  />
                  <Input
                    label="From year"
                    type="number"
                    value={newSylFrom}
                    onChange={(e) => setNewSylFrom(e.target.value)}
                    required
                  />
                  <Input
                    label="To year"
                    type="number"
                    value={newSylTo}
                    onChange={(e) => setNewSylTo(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" variant="secondary" size="sm" loading={busy}>
                  Add Syllabus Version
                </Button>
              </form>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Add Sitting or Paper Component</CardTitle>
                  <CardDescription>
                    Register extra exam sittings or paper components for {selectedQualification}.
                  </CardDescription>
                </div>
              </CardHeader>
              <form
                onSubmit={(e) => void handleAddSession(e)}
                className="mb-4 flex flex-wrap items-end gap-2 border-b border-[var(--pp-border)] pb-4"
              >
                <Input
                  label="Year"
                  type="number"
                  value={newSesYear}
                  onChange={(e) => setNewSesYear(e.target.value)}
                  required
                />
                <Select
                  label="Series"
                  value={newSesSeries}
                  onChange={(e) => setNewSesSeries(e.target.value as ExamSession)}
                  options={EXAM_SESSIONS.map((s) => ({ label: s, value: s }))}
                />
                <Button type="submit" variant="secondary" size="sm" loading={busy}>
                  Add Sitting
                </Button>
              </form>

              <form onSubmit={(e) => void handleAddComponent(e)} className="space-y-3">
                <Select
                  label="Subject"
                  value={effectiveNewCompSubjectId}
                  onChange={(e) => setNewCompSubjectId(e.target.value)}
                  options={subjects.map((s) => ({
                    label: `${s.subjectCode} · ${s.subjectName}`,
                    value: s.id,
                  }))}
                />
                <div className="grid grid-cols-3 gap-2">
                  <Input
                    label="Paper"
                    value={newCompPaper}
                    onChange={(e) => setNewCompPaper(e.target.value)}
                    required
                  />
                  <Input
                    label="Variant"
                    value={newCompVariant}
                    onChange={(e) => setNewCompVariant(e.target.value)}
                    required
                  />
                  <Input
                    label="Code"
                    value={newCompCode}
                    onChange={(e) => setNewCompCode(e.target.value)}
                    required
                  />
                </div>
                <Input
                  label="Component title"
                  value={newCompTitle}
                  onChange={(e) => setNewCompTitle(e.target.value)}
                  placeholder="e.g. Theory & Problem Solving"
                  required
                />
                <div className="grid grid-cols-3 gap-2">
                  <Input
                    label="Assessment"
                    value={newCompType}
                    onChange={(e) => setNewCompType(e.target.value)}
                    required
                  />
                  <Input
                    label="Minutes"
                    type="number"
                    value={newCompDuration}
                    onChange={(e) => setNewCompDuration(e.target.value)}
                  />
                  <Input
                    label="Marks"
                    type="number"
                    value={newCompMarks}
                    onChange={(e) => setNewCompMarks(e.target.value)}
                  />
                </div>
                <Button type="submit" variant="secondary" size="sm" loading={busy}>
                  Add Component
                </Button>
              </form>
            </Card>
          </div>
        </div>
      )}

      {section === 'sources' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Register Authorised Resource Source</CardTitle>
              <CardDescription>
                Define attribution, embedding rights, and source adapter mapping for provider
                entries.
              </CardDescription>
            </div>
          </CardHeader>
          <form onSubmit={(e) => void handleAddSource(e)} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                label="Source name"
                value={newSrcName}
                onChange={(e) => setNewSrcName(e.target.value)}
                placeholder="e.g. School Academic Drive"
                required
              />
              <Select
                label="Provider classification"
                value={newSrcProvider}
                onChange={(e) => setNewSrcProvider(e.target.value as RepositoryProviderType)}
                options={REPOSITORY_PROVIDER_TYPES.map((pt) => ({
                  label: REPOSITORY_PROVIDER_LABELS[pt],
                  value: pt,
                }))}
              />
              <Select
                label="Adapter"
                value={newSrcAdapter}
                onChange={(e) => setNewSrcAdapter(e.target.value as SourceAdapterKey)}
                options={SOURCE_ADAPTER_KEYS.map((k) => ({
                  label: SOURCE_ADAPTER_REGISTRY[k].displayName,
                  value: k,
                }))}
              />
            </div>
            <Input
              label="Base URL (https://)"
              value={newSrcUrl}
              onChange={(e) => setNewSrcUrl(e.target.value)}
              required
            />
            <Input
              label="Attribution statement"
              value={newSrcAttr}
              onChange={(e) => setNewSrcAttr(e.target.value)}
              required
            />
            <Input
              label="Terms summary"
              value={newSrcTerms}
              onChange={(e) => setNewSrcTerms(e.target.value)}
              required
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-[var(--pp-text-secondary)]">
                <input
                  type="checkbox"
                  checked={newSrcEmbed}
                  onChange={(e) => setNewSrcEmbed(e.target.checked)}
                  className="h-4 w-4 accent-[var(--pp-accent)]"
                />
                <span>Supports authorised inline PDF embedding</span>
              </label>
              <Button type="submit" variant="primary" size="sm" loading={busy}>
                Register Source
              </Button>
            </div>
          </form>
        </Card>
      )}

      {section === 'admins' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Repository Administrators</CardTitle>
              <CardDescription>
                Grant or revoke central catalogue write permissions by Firebase Auth UID.
              </CardDescription>
            </div>
            <Shield className="h-4 w-4 text-[var(--pp-accent)]" aria-hidden="true" />
          </CardHeader>

          <form
            onSubmit={(e) => void handleGrantAdmin(e)}
            className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
          >
            <Input
              label="Firebase Auth UID"
              value={newAdminUid}
              onChange={(e) => setNewAdminUid(e.target.value)}
              placeholder="uid_..."
              required
            />
            <Input
              label="Role label"
              value={newAdminLabel}
              onChange={(e) => setNewAdminLabel(e.target.value)}
              placeholder="e.g. Curriculum Curator"
              required
            />
            <div className="flex items-end">
              <Button type="submit" variant="primary" size="sm" loading={busy}>
                Grant Admin Access
              </Button>
            </div>
          </form>

          <div className="divide-y divide-[var(--pp-border)] border-t border-[var(--pp-border)]">
            <div className="flex items-center justify-between py-2.5 text-xs">
              <div>
                <p className="font-medium text-[var(--pp-text-primary)]">
                  bilalmengrani6@gmail.com (Primary Owner)
                </p>
                <p className="text-[var(--pp-text-muted)]">
                  Built-in verified Firebase Auth claim rule
                </p>
              </div>
              <Badge variant="accent">Primary Admin</Badge>
            </div>
            {admins.map((adm) => (
              <div key={adm.id} className="flex items-center justify-between py-2.5 text-xs">
                <div>
                  <p className="font-mono font-medium text-[var(--pp-text-primary)]">
                    {adm.userId}
                  </p>
                  <p className="text-[var(--pp-text-muted)]">{adm.label}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  leftIcon={<Trash2 className="h-3.5 w-3.5 text-[var(--pp-danger)]" />}
                  onClick={() => void handleRevokeAdmin(adm.userId)}
                >
                  Revoke
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Adapter Manifest Ingestion Dialog */}
      <Dialog
        open={manifestOpen}
        onClose={() => setManifestOpen(false)}
        title="Ingest Resource Manifest via Source Adapter"
        description="Validates manifest JSON against the selected adapter policy before writing records to Firestore."
        maxWidthClass="max-w-2xl"
        footer={
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setManifestOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={busy}
              onClick={() => void handleIngestManifest()}
            >
              Validate &amp; Ingest
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Source adapter"
              value={manifestAdapterKey}
              onChange={(e) => setManifestAdapterKey(e.target.value as SourceAdapterKey)}
              options={SOURCE_ADAPTER_KEYS.map((k) => ({
                label: SOURCE_ADAPTER_REGISTRY[k].displayName,
                value: k,
              }))}
            />
            <Select
              label="Target source record"
              value={effectiveManifestSourceId}
              onChange={(e) => setManifestSourceId(e.target.value)}
              options={sources.map((s) => ({ label: s.name, value: s.id }))}
            />
          </div>

          <Alert
            variant="info"
            title="Adapter policy"
            description={SOURCE_ADAPTER_REGISTRY[manifestAdapterKey].ingestionPolicyNote}
          />

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--pp-text-secondary)]">
              Manifest JSON ({QUALIFICATIONS.join(', ')})
            </label>
            <textarea
              value={manifestJson}
              onChange={(e) => setManifestJson(e.target.value)}
              rows={12}
              spellCheck={false}
              className="w-full rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-bg)] p-3 font-mono text-xs text-[var(--pp-text-primary)] focus:border-[var(--pp-accent)] focus:outline-none"
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}
