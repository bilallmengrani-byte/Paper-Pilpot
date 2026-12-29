import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RESOURCE_FILTERS,
  ORIGINAL_SAMPLE_RESOURCES,
  assertValidResourceRelations,
  authorisedResourceBundleSchema,
  buildResourceActivityDocId,
  buildResourceBookmarkDocId,
  buildResourceCollectionItemDocId,
  createResourceInputSchema,
  filterAndSortResources,
  formatFileSizeBytes,
  paginateItems,
  validateSafeExternalUrl,
  type Resource,
  type Subject,
  type Syllabus,
} from './index';

const nowIso = '2026-12-29T00:00:00.000Z';

function makeSubject(overrides: Partial<Subject> = {}): Subject {
  return {
    id: 'sub_1',
    userId: 'user_1',
    board: 'Cambridge International',
    qualification: 'IGCSE',
    subjectCode: 'CUSTOM-MATH',
    subjectName: 'Mathematics',
    sourceType: 'student_custom',
    isSampleData: false,
    createdAt: nowIso,
    updatedAt: nowIso,
    ...overrides,
  };
}

function makeSyllabus(overrides: Partial<Syllabus> = {}): Syllabus {
  return {
    id: 'syl_1',
    userId: 'user_1',
    subjectId: 'sub_1',
    board: 'Cambridge International',
    qualification: 'IGCSE',
    syllabusCode: 'LOCAL-M1',
    syllabusVersion: '2026-2028',
    sourceType: 'authorised_manual',
    isSampleData: false,
    createdAt: nowIso,
    updatedAt: nowIso,
    ...overrides,
  };
}

function makeResource(overrides: Partial<Resource> = {}): Resource {
  return {
    id: 'res_1',
    userId: 'user_1',
    subjectId: 'sub_1',
    subjectCode: 'CUSTOM-MATH',
    subjectName: 'Mathematics',
    syllabusId: 'syl_1',
    syllabusCode: 'LOCAL-M1',
    resourceType: 'question_paper',
    title: 'Paper 2 Practice Set',
    paperCode: 'M-2025-P2-V1',
    year: 2025,
    session: 'May/Jun',
    variant: '1',
    component: 'Paper 2',
    storageKind: 'external_link',
    externalUrl: 'https://example.edu/papers/math-p2',
    sourceType: 'authorised_external',
    authorisationStatus: 'authorised',
    availabilityStatus: 'available',
    isSampleData: false,
    createdAt: nowIso,
    updatedAt: nowIso,
    ...overrides,
  };
}

describe('resource library domain logic, safety, and filtering', () => {
  it('validates safe https/http external URLs and rejects unsafe schemes or credentials', () => {
    const valid = validateSafeExternalUrl('https://www.cambridgeinternational.org/programmes/');
    expect(valid.ok).toBe(true);
    expect(valid.hostname).toBe('www.cambridgeinternational.org');

    expect(validateSafeExternalUrl('javascript:alert(1)').ok).toBe(false);
    expect(validateSafeExternalUrl('data:text/html,<script>alert(1)</script>').ok).toBe(false);
    expect(validateSafeExternalUrl('file:///etc/passwd').ok).toBe(false);
    expect(validateSafeExternalUrl('https://user:pass@example.com/file.pdf').ok).toBe(false);
    expect(validateSafeExternalUrl('not-a-url').ok).toBe(false);
  });

  it('validates resource creation payloads and rejects mismatched subject/syllabus ownership', () => {
    const subject = makeSubject();
    const syllabus = makeSyllabus();
    const unrelatedSyllabus = makeSyllabus({ id: 'syl_other', subjectId: 'sub_other' });

    const validInput = createResourceInputSchema.safeParse({
      subjectId: subject.id,
      syllabusId: syllabus.id,
      resourceType: 'question_paper',
      title: 'School Mock Paper 2',
      paperCode: 'MOCK-P2',
      year: 2025,
      session: 'May/Jun',
      variant: '2',
      component: 'Paper 2',
      storageKind: 'external_link',
      externalUrl: 'https://school.edu/papers/mock-p2',
      sourceType: 'authorised_external',
      authorisationStatus: 'authorised',
      availabilityStatus: 'available',
      isSampleData: false,
    });
    expect(validInput.success).toBe(true);

    // Reject javascript: external URL in schema
    const unsafeInput = createResourceInputSchema.safeParse({
      subjectId: subject.id,
      syllabusId: null,
      resourceType: 'question_paper',
      title: 'Unsafe Resource',
      storageKind: 'external_link',
      externalUrl: 'javascript:alert(document.cookie)',
      sourceType: 'authorised_external',
      authorisationStatus: 'unverified',
      availabilityStatus: 'available',
    });
    expect(unsafeInput.success).toBe(false);

    expect(() =>
      assertValidResourceRelations(
        {
          userId: 'user_1',
          subjectId: subject.id,
          syllabusId: unrelatedSyllabus.id,
          storageKind: 'metadata_only',
        },
        subject,
        unrelatedSyllabus,
      ),
    ).toThrow(/does not belong to the chosen subject/i);

    expect(() =>
      assertValidResourceRelations(
        {
          userId: 'user_2',
          subjectId: subject.id,
          syllabusId: null,
          storageKind: 'metadata_only',
        },
        subject,
        null,
      ),
    ).toThrow(/another student account/i);
  });

  it('filters across search, subject, year, session, variant, component, resource type, bookmarks, and collections', () => {
    const r1 = makeResource({
      id: 'r1',
      subjectId: 'sub_1',
      title: 'Algebra Practice Paper',
      paperCode: 'ALG-2025-12',
      year: 2025,
      session: 'May/Jun',
      variant: '2',
      component: 'Paper 2',
      resourceType: 'question_paper',
    });
    const r2 = makeResource({
      id: 'r2',
      subjectId: 'sub_2',
      subjectCode: 'CUSTOM-CS',
      subjectName: 'Computer Science',
      title: 'Logic Gates Mark Scheme',
      paperCode: 'CS-2024-11',
      year: 2024,
      session: 'Oct/Nov',
      variant: '1',
      component: 'Paper 1',
      resourceType: 'mark_scheme',
    });
    const r3 = makeResource({
      id: 'r3',
      subjectId: 'sub_1',
      title: 'Geometry Formula Sheet',
      paperCode: 'GEO-FS-2023',
      year: 2023,
      session: 'Feb/Mar',
      variant: '1',
      component: 'Notes',
      resourceType: 'formula_sheet',
    });

    const context = {
      bookmarkedIds: new Set(['r2']),
      recentTimestampByResourceId: new Map([['r3', '2026-12-29T12:00:00.000Z']]),
      collectionResourceIds: new Set(['r1', 'r3']),
    };

    // Search by paper code
    const byCode = filterAndSortResources(
      [r1, r2, r3],
      { ...DEFAULT_RESOURCE_FILTERS, search: 'CS-2024' },
      context,
    );
    expect(byCode.map((r) => r.id)).toEqual(['r2']);

    // Combined filters (subject + year + session + variant + type)
    const combined = filterAndSortResources(
      [r1, r2, r3],
      {
        ...DEFAULT_RESOURCE_FILTERS,
        subjectId: 'sub_1',
        year: '2025',
        session: 'May/Jun',
        variant: '2',
        component: 'Paper 2',
        resourceType: 'question_paper',
      },
      context,
    );
    expect(combined.map((r) => r.id)).toEqual(['r1']);

    // Bookmarked view
    const bookmarked = filterAndSortResources(
      [r1, r2, r3],
      { ...DEFAULT_RESOURCE_FILTERS, viewTab: 'bookmarked' },
      context,
    );
    expect(bookmarked.map((r) => r.id)).toEqual(['r2']);

    // Recent view
    const recent = filterAndSortResources(
      [r1, r2, r3],
      { ...DEFAULT_RESOURCE_FILTERS, viewTab: 'recent' },
      context,
    );
    expect(recent.map((r) => r.id)).toEqual(['r3']);

    // Collection filter + ascending year sort
    const colFiltered = filterAndSortResources(
      [r1, r2, r3],
      { ...DEFAULT_RESOURCE_FILTERS, collectionId: 'col_1', sortBy: 'year_asc' },
      context,
    );
    expect(colFiltered.map((r) => r.id)).toEqual(['r3', 'r1']);
  });

  it('paginates results deterministically and formats file sizes cleanly', () => {
    const items = Array.from({ length: 23 }, (_, i) => i + 1);
    const page2 = paginateItems(items, 2, 10);
    expect(page2.pageItems).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    expect(page2.totalPages).toBe(3);
    expect(page2.startIndex).toBe(11);
    expect(page2.endIndex).toBe(20);

    const emptyPage = paginateItems([], 2, 10);
    expect(emptyPage.currentPage).toBe(1);
    expect(emptyPage.startIndex).toBe(0);
    expect(emptyPage.endIndex).toBe(0);

    expect(formatFileSizeBytes(512)).toBe('512 B');
    expect(formatFileSizeBytes(2048)).toBe('2.0 KB');
    expect(formatFileSizeBytes(3 * 1024 * 1024)).toBe('3.0 MB');
  });

  it('generates safe deterministic IDs and validates resource import bundles without fabricating Cambridge content', () => {
    expect(buildResourceBookmarkDocId('uid_1', 'res_1')).toMatch(/^[a-zA-Z0-9_-]{1,128}$/);
    expect(buildResourceCollectionItemDocId('col_1', 'res_1')).toMatch(/^[a-zA-Z0-9_-]{1,128}$/);
    expect(buildResourceActivityDocId('uid_1', 'res_1')).toMatch(/^[a-zA-Z0-9_-]{1,128}$/);

    const validBundle = authorisedResourceBundleSchema.safeParse({
      resources: [
        {
          subjectCode: 'CUSTOM-01',
          qualification: 'IGCSE',
          resourceType: 'syllabus',
          title: 'School Authorised Outline',
          externalUrl: 'https://example.edu/outline',
          sourceType: 'authorised_external',
          authorisationStatus: 'authorised',
        },
      ],
    });
    expect(validBundle.success).toBe(true);

    // Ensure sample seeds remain original, non-Cambridge, and free of external mirror URLs
    for (const seed of ORIGINAL_SAMPLE_RESOURCES) {
      expect(seed.sourceType).toBe('original_sample');
      expect(seed.title).toContain('Original Example');
      expect(seed.paperCode.startsWith('EX-')).toBe(true);
      expect(seed.storageKind).toBe('metadata_only');
    }
  });
});
