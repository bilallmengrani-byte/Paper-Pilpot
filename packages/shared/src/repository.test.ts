import { describe, expect, it } from 'vitest';
import {
  CAMBRIDGE_QUALIFICATION_SEEDS,
  CAMBRIDGE_SOURCE_SEEDS,
  CAMBRIDGE_SUBJECT_SEEDS,
} from './cambridgeCatalogue';
import { QUALIFICATIONS } from './constants';
import {
  assertValidRepositoryRelations,
  buildCatalogueSubjectDocId,
  buildCatalogueSyllabusDocId,
  buildExamSessionCode,
  buildExamSessionDocId,
  buildPairedPaperGroupKey,
  buildPaperComponentDocId,
  buildQualificationDocId,
  buildRepositoryDedupeKey,
  buildRepositorySearchTokens,
  createRepositoryResourceSchema,
  getSourceAdapter,
  validateDomainForProvider,
  type CatalogueQualification,
  type CatalogueSubject,
  type CatalogueSyllabus,
  type ExamSessionRecord,
  type PaperComponent,
  type ResourceSource,
} from './repository';

const nowIso = '2026-12-29T00:00:00.000Z';

function buildFixtureContext() {
  const qualification: CatalogueQualification = {
    id: buildQualificationDocId('Cambridge International', 'IGCSE'),
    board: 'Cambridge International',
    qualification: 'IGCSE',
    name: 'Cambridge IGCSE',
    description: 'IGCSE track',
    displayOrder: 1,
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const subject: CatalogueSubject = {
    id: buildCatalogueSubjectDocId(qualification.id, '0478'),
    qualificationId: qualification.id,
    board: 'Cambridge International',
    qualification: 'IGCSE',
    subjectCode: '0478',
    subjectName: 'Computer Science',
    subjectGroup: 'Computing & Technology',
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const syllabus: CatalogueSyllabus = {
    id: buildCatalogueSyllabusDocId(subject.id, '0478', '2026-2028'),
    qualificationId: qualification.id,
    subjectId: subject.id,
    board: 'Cambridge International',
    qualification: 'IGCSE',
    subjectCode: '0478',
    syllabusCode: '0478',
    syllabusVersion: '2026-2028',
    effectiveFromYear: 2026,
    effectiveToYear: 2028,
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const session: ExamSessionRecord = {
    id: buildExamSessionDocId(qualification.id, 2026, 'May/Jun'),
    board: 'Cambridge International',
    qualificationId: qualification.id,
    qualification: 'IGCSE',
    year: 2026,
    session: 'May/Jun',
    sessionCode: buildExamSessionCode(2026, 'May/Jun'),
    label: 'May/Jun 2026',
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const component: PaperComponent = {
    id: buildPaperComponentDocId(subject.id, '1', '2'),
    qualificationId: qualification.id,
    subjectId: subject.id,
    syllabusId: syllabus.id,
    subjectCode: '0478',
    paperNumber: '1',
    variant: '2',
    componentCode: '12',
    title: 'Paper 1: Computer Systems',
    assessmentType: 'Written',
    durationMinutes: 105,
    totalMarks: 75,
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const officialSource: ResourceSource = {
    id: 'src_cambridge_official_main',
    name: 'Cambridge Assessment International Education (Official)',
    providerType: 'official_cambridge',
    adapterKey: 'cambridge_official',
    baseUrl: 'https://www.cambridgeinternational.org',
    attributionText: 'Cambridge official pages',
    termsSummary: 'Official links only',
    supportsInlineEmbed: false,
    hasPublicApi: false,
    redistributionPermitted: false,
    availabilityStatus: 'operational',
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const partnerSource: ResourceSource = {
    ...officialSource,
    id: 'src_authorised_partner',
    name: 'Authorised Educational Provider',
    providerType: 'authorised_partner',
    adapterKey: 'authorised_manifest',
    supportsInlineEmbed: true,
  };

  return {
    qualification,
    subject,
    syllabus,
    session,
    component,
    officialSource,
    partnerSource,
  };
}

describe('Cambridge Examination Repository domain & source adapters', () => {
  it('supports all 4 Cambridge qualifications with genuine non-empty syllabus codes', () => {
    expect(QUALIFICATIONS).toEqual(['IGCSE', 'O-Level', 'AS-Level', 'A-Level']);
    expect(CAMBRIDGE_QUALIFICATION_SEEDS).toHaveLength(4);

    for (const qual of QUALIFICATIONS) {
      const subjectsForQual = CAMBRIDGE_SUBJECT_SEEDS.filter((s) => s.qualification === qual);
      expect(subjectsForQual.length).toBeGreaterThanOrEqual(6);
      for (const s of subjectsForQual) {
        expect(s.subjectCode).toMatch(/^\d{4}$/);
        expect(s.components.length).toBeGreaterThanOrEqual(1);
      }
    }

    // Spot-check genuine Cambridge syllabus codes
    expect(
      CAMBRIDGE_SUBJECT_SEEDS.some((s) => s.qualification === 'IGCSE' && s.subjectCode === '0478'),
    ).toBe(true);
    expect(
      CAMBRIDGE_SUBJECT_SEEDS.some(
        (s) => s.qualification === 'O-Level' && s.subjectCode === '4024',
      ),
    ).toBe(true);
    expect(
      CAMBRIDGE_SUBJECT_SEEDS.some(
        (s) => s.qualification === 'AS-Level' && s.subjectCode === '9709',
      ),
    ).toBe(true);
    expect(
      CAMBRIDGE_SUBJECT_SEEDS.some(
        (s) => s.qualification === 'A-Level' && s.subjectCode === '9618',
      ),
    ).toBe(true);
    expect(CAMBRIDGE_SOURCE_SEEDS.every((src) => src.hasPublicApi === false)).toBe(true);
  });

  it('generates consistent pairedPaperGroupKey and unique dedupeKey across QP and Mark Scheme', () => {
    const qpGroup = buildPairedPaperGroupKey({
      qualification: 'IGCSE',
      subjectCode: '0478',
      examYear: 2026,
      examSession: 'May/Jun',
      paperNumber: '1',
      paperVariant: '2',
    });
    const msGroup = buildPairedPaperGroupKey({
      qualification: 'IGCSE',
      subjectCode: '0478',
      examYear: 2026,
      examSession: 'May/Jun',
      paperNumber: '1',
      paperVariant: '2',
    });
    expect(qpGroup).toBe(msGroup);

    const qpDedupe = buildRepositoryDedupeKey({
      qualification: 'IGCSE',
      subjectCode: '0478',
      examYear: 2026,
      examSession: 'May/Jun',
      paperNumber: '1',
      paperVariant: '2',
      resourceType: 'question_paper',
    });
    const msDedupe = buildRepositoryDedupeKey({
      qualification: 'IGCSE',
      subjectCode: '0478',
      examYear: 2026,
      examSession: 'May/Jun',
      paperNumber: '1',
      paperVariant: '2',
      resourceType: 'mark_scheme',
    });
    expect(qpDedupe).not.toBe(msDedupe);
  });

  it('enforces cambridgeinternational.org domain integrity for official_cambridge provider', () => {
    expect(
      validateDomainForProvider(
        'official_cambridge',
        'https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-igcse-computer-science-0478/',
      ).ok,
    ).toBe(true);

    const spoofed = validateDomainForProvider(
      'official_cambridge',
      'https://unofficial-mirror.example.com/0478_s25_qp_12.pdf',
    );
    expect(spoofed.ok).toBe(false);
    expect(spoofed.error).toContain('cambridgeinternational.org');

    expect(
      validateDomainForProvider(
        'authorised_partner',
        'https://school-repository.example.edu/papers/0478_s25_qp_12.pdf',
      ).ok,
    ).toBe(true);
  });

  it('rejects duplicate repository keys, mismatched relations, and unauthorised embedding', () => {
    const ctx = buildFixtureContext();
    const baseInput = createRepositoryResourceSchema.parse({
      board: 'Cambridge International',
      qualificationId: ctx.qualification.id,
      qualification: 'IGCSE',
      subjectId: ctx.subject.id,
      syllabusId: ctx.syllabus.id,
      sessionId: ctx.session.id,
      componentId: ctx.component.id,
      paperNumber: '1',
      paperVariant: '2',
      componentCode: '12',
      resourceType: 'syllabus_guide',
      documentTitle: 'Cambridge IGCSE Computer Science 0478 Syllabus',
      sourceId: ctx.officialSource.id,
      sourceUrl: 'https://www.cambridgeinternational.org/igcse-0478',
      allowEmbed: false,
      accessPermission: 'external_redirect',
      availabilityStatus: 'external_only',
      fileFormat: 'external_page',
    });

    const first = assertValidRepositoryRelations({
      input: baseInput,
      qualification: ctx.qualification,
      subject: ctx.subject,
      syllabus: ctx.syllabus,
      session: ctx.session,
      component: ctx.component,
      source: ctx.officialSource,
      existingDedupeKeys: new Set(),
    });

    expect(() =>
      assertValidRepositoryRelations({
        input: baseInput,
        qualification: ctx.qualification,
        subject: ctx.subject,
        syllabus: ctx.syllabus,
        session: ctx.session,
        component: ctx.component,
        source: ctx.officialSource,
        existingDedupeKeys: new Set([first.dedupeKey]),
      }),
    ).toThrow(/Duplicate repository record/i);

    expect(() =>
      assertValidRepositoryRelations({
        input: { ...baseInput, allowEmbed: true },
        qualification: ctx.qualification,
        subject: ctx.subject,
        syllabus: ctx.syllabus,
        session: ctx.session,
        component: ctx.component,
        source: ctx.officialSource,
        existingDedupeKeys: new Set(),
      }),
    ).toThrow(/does not permit inline embedding/i);
  });

  it('caps searchTokens cleanly at 20 items and normalizes adapter manifests safely', () => {
    const tokens = buildRepositorySearchTokens({
      subjectCode: '0478',
      subjectName:
        'Cambridge International IGCSE Computer Science Systems Programming Algorithms Logic Theory Practice',
      syllabusCode: '0478',
      examYear: 2026,
      examSession: 'May/Jun',
      paperNumber: '1',
      componentCode: '12',
      resourceType: 'syllabus_guide',
      documentTitle:
        'Official Syllabus Overview With Extra Descriptive Terms For Token Deduplication Verification',
    });
    expect(tokens.length).toBeGreaterThanOrEqual(5);
    expect(tokens.length).toBeLessThanOrEqual(20);
    expect(tokens).toContain('0478');
    expect(tokens).toContain('s26');

    const ctx = buildFixtureContext();
    const adapter = getSourceAdapter('cambridge_official');
    expect(adapter.supportsAutomatedIngestion).toBe(false);

    const normalized = adapter.normalizeManifest(
      {
        adapterKey: 'cambridge_official',
        resources: [
          {
            qualification: 'IGCSE',
            subjectCode: '0478',
            examYear: 2026,
            examSession: 'May/Jun',
            paperNumber: '1',
            paperVariant: '2',
            componentCode: '12',
            resourceType: 'syllabus_guide',
            documentTitle: 'Cambridge IGCSE Computer Science 0478 Guide',
            sourceUrl: 'https://www.cambridgeinternational.org/programmes/0478',
            fileFormat: 'external_page',
          },
        ],
      },
      {
        source: ctx.officialSource,
        qualifications: [ctx.qualification],
        subjects: [ctx.subject],
        syllabuses: [ctx.syllabus],
        sessions: [ctx.session],
        components: [ctx.component],
      },
    );
    expect(normalized).toHaveLength(1);
    expect(normalized[0]?.accessPermission).toBe('external_redirect');
  });
});
