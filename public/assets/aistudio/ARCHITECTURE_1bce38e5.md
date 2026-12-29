# PaperPilot
**Technical Architecture Document — Version 1.0**

## 1. Architecture Overview

PaperPilot will use a modular monolith architecture with shared TypeScript packages.

The objective is to maintain a clear separation between product modules without introducing unnecessary distributed systems complexity.

### Architecture principles

- Shared business logic across platforms.
- Strong separation of UI, business logic and data access.
- Secure user-owned data.
- Modular feature development.
- Offline-capable data structures.
- AI integrations isolated from core functionality.
- Maintainable architecture suitable for a growing product.

## 2. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Web frontend | Next.js + TypeScript | Web application |
| Mobile frontend | React Native + Expo | Android and iOS |
| Web styling | Tailwind CSS | Responsive styling |
| Mobile styling | NativeWind or shared tokens | Consistent mobile design |
| Backend | Supabase | Backend services |
| Database | PostgreSQL | Persistent data |
| Authentication | Supabase Auth | User identity |
| File storage | Supabase Storage | Private user files |
| Realtime | Supabase Realtime | Group updates |
| Charts | Recharts | Analytics |
| PDF viewer | PDF.js | Web PDF rendering |
| Validation | Zod | Data validation |
| Package management | pnpm | Dependency management |
| Monorepo | Turborepo | Build orchestration |
| Deployment | Vercel + Expo/EAS | Web and mobile deployment |

**Important:** Supabase provides backend infrastructure, but application-specific business rules, validation and permissions still need to be implemented.

## 3. High-Level System Architecture

```mermaid
flowchart TD
    WEB[Next.js Web App]
    MOBILE[React Native Mobile App]

    SHARED[Shared TypeScript Packages]

    AUTH[Supabase Auth]
    API[Application Data Layer]
    DB[(PostgreSQL)]
    STORAGE[Supabase Storage]
    REALTIME[Supabase Realtime]

    AI[AI Provider Adapter]
    ENGINE[Learning and Mistake Engines]

    WEB --> SHARED
    MOBILE --> SHARED

    SHARED --> AUTH
    SHARED --> API

    API --> DB
    API --> STORAGE
    API --> REALTIME

    API --> ENGINE
    ENGINE --> AI
```

Both applications should use the same core data definitions and business rules.

The AI provider should be accessed through a controlled server-side adapter. Secret API keys must never be embedded in the web or mobile application.

## 4. Monorepo Structure

```text
paperpilot/
│
├── apps/
│   ├── web/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── lib/
│   │   └── public/
│   │
│   └── mobile/
│       ├── app/
│       ├── components/
│       ├── features/
│       ├── hooks/
│       └── assets/
│
├── packages/
│   ├── shared/
│   │   ├── types/
│   │   ├── schemas/
│   │   └── constants/
│   │
│   ├── exam-engine/
│   ├── mistake-engine/
│   ├── revision-engine/
│   ├── analytics-engine/
│   ├── ai/
│   ├── design-tokens/
│   └── supabase/
│
├── supabase/
│   ├── migrations/
│   ├── functions/
│   └── seed/
│
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   └── UI-UX-SPEC.md
│
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

Each feature should own its screens, components, hooks and application logic.

Avoid putting all business logic into shared utility files.

## 5. Core Database Design

Use PostgreSQL with UUID primary keys, timestamps and foreign-key relationships.

### User and academic structure

**profiles**
- id
- display_name
- avatar_path
- timezone
- created_at
- updated_at

**subjects**
- id
- board
- subject_code
- subject_name

**syllabuses**
- id
- subject_id
- syllabus_code
- syllabus_version
- effective_from
- effective_to

**topics**
- id
- syllabus_id
- parent_topic_id
- title
- description
- display_order

**user_subjects**
- id
- user_id
- subject_id
- syllabus_id
- exam_date

### Resource management

**resources**
- id
- subject_id
- syllabus_id
- resource_type
- title
- year
- session
- variant
- component
- external_url
- source_type
- authorisation_status

**user_files**
- id
- user_id
- storage_path
- filename
- mime_type
- file_size
- created_at

**bookmarks**
- id
- user_id
- resource_id
- created_at

### Examination system

**attempts**
- id
- user_id
- resource_id
- started_at
- submitted_at
- duration_seconds
- status
- total_marks
- score
- created_at

**answers**
- id
- attempt_id
- question_reference
- answer_content
- answer_type
- is_flagged
- updated_at

**scores**
- id
- attempt_id
- awarded_marks
- total_marks
- marking_method
- recorded_at

### Mistake Intelligence

**mistakes**
- id
- user_id
- attempt_id
- topic_id
- answer_id
- category
- description
- detection_source
- confidence
- status
- created_at
- resolved_at

**mistake_reviews**
- id
- mistake_id
- user_id
- review_notes
- reviewed_at

### Learning and revision

**topic_progress**
- id
- user_id
- topic_id
- confidence_level
- completion_status
- updated_at

**flashcards**
- id
- user_id
- topic_id
- front_content
- back_content
- source_mistake_id
- created_at

**review_schedules**
- id
- flashcard_id
- next_review_at
- interval_days
- ease_factor
- repetition_count

**revision_sessions**
- id
- user_id
- topic_id
- scheduled_at
- completed_at
- duration_minutes
- status

### AI feedback

**ai_feedback**
- id
- user_id
- attempt_id
- answer_id
- reference_source
- estimated_marks
- maximum_marks
- feedback_content
- confidence_level
- created_at

### Study Groups

**groups**
- id
- name
- description
- created_by
- visibility
- created_at

**group_members**
- id
- group_id
- user_id
- role
- joined_at

**group_messages**
- id
- group_id
- sender_id
- content
- created_at
- moderation_status

**group_goals**
- id
- group_id
- title
- target_date
- created_by

**notifications**
- id
- user_id
- notification_type
- payload
- read_at
- created_at

## 6. Important Database Relationships

```mermaid
erDiagram
    PROFILES ||--o{ ATTEMPTS : creates
    PROFILES ||--o{ MISTAKES : records
    PROFILES ||--o{ USER_SUBJECTS : selects

    SUBJECTS ||--o{ SYLLABUSES : contains
    SYLLABUSES ||--o{ TOPICS : defines

    ATTEMPTS ||--o{ ANSWERS : contains
    ATTEMPTS ||--o{ SCORES : receives
    ATTEMPTS ||--o{ MISTAKES : produces

    TOPICS ||--o{ MISTAKES : associated_with
    TOPICS ||--o{ TOPIC_PROGRESS : tracks

    MISTAKES ||--o{ MISTAKE_REVIEWS : reviewed_in
    MISTAKES ||--o{ FLASHCARDS : generates

    GROUPS ||--o{ GROUP_MEMBERS : contains
    GROUPS ||--o{ GROUP_MESSAGES : contains
```

Additional constraints and indexes should be added during database implementation.

## 7. Core Data Flow

### The most important PaperPilot workflow

```mermaid
flowchart TD
    A[Student starts paper] --> B[Create attempt]
    B --> C[Save answers]
    C --> D[Submit attempt]
    D --> E[Record score]
    E --> F[Record mistakes]
    F --> G[Associate syllabus topics]
    G --> H[Update topic progress]
    H --> I[Analyse recurring weaknesses]
    I --> J[Generate revision recommendations]
    J --> K[Student practises again]
```

This is the central product workflow and should be implemented before secondary modules.

## 8. Mistake Intelligence Engine

The engine should initially use deterministic logic rather than depending on an AI model.

### Inputs
- Mistake category.
- Associated topic.
- Number of recorded occurrences.
- Recent practice results.
- Last review date.
- Student confidence.

### Outputs
- Recurring weakness indicators.
- Topics requiring attention.
- Suggested revision actions.
- Resolved and unresolved mistake summaries.

### Example logic

A student records multiple mistakes under the same topic.

The engine:
1. Counts mistakes associated with the topic.
2. Checks how recently they occurred.
3. Checks whether the student has reviewed them.
4. Considers recent practice performance.
5. Assigns a revision priority.
6. Displays the reasoning behind the recommendation.

Do not treat one recorded mistake as proof that a student does not understand an entire topic.

## 9. AI Integration

AI functionality should be isolated behind an AI service adapter.

Example interface:

```ts
interface MarkingRequest {
  answer: string;
  maximumMarks: number;
  referenceMaterial: string;
}

interface MarkingResult {
  estimatedMarks: number | null;
  missingPoints: string[];
  feedback: string;
  confidence: "low" | "medium" | "high";
}
```

The actual implementation should:
- Validate uploaded content.
- Verify that reference material is available.
- Send requests through a server-side function.
- Validate model output.
- Store feedback and reference information.
- Display uncertainty.
- Handle timeouts and provider failures.

AI must not be responsible for core account, paper, attempt or mistake functionality.

## 10. API and Application Modules

Organise application functionality around domain modules:

- Authentication
- Subjects
- Syllabuses
- Resources
- Attempts
- Answers
- Scores
- Mistakes
- Topic Progress
- Revision
- Flashcards
- Analytics
- Groups
- Notifications
- AI Marking

Each module should expose clear operations and validate incoming data.

For example:

```text
attempts.create()
attempts.saveAnswer()
attempts.submit()
attempts.getHistory()

mistakes.create()
mistakes.update()
mistakes.review()
mistakes.getRecurring()

revision.getRecommendations()
revision.completeSession()
```

These are logical application operations, not a requirement to expose every operation as a public HTTP endpoint.

## 11. Security and Privacy

Security is a core requirement because PaperPilot is intended for students, including minors.

### Authentication
- Use Supabase Auth.
- Never store plaintext passwords.
- Protect authenticated routes.
- Validate user sessions.

### Row Level Security
Enable PostgreSQL Row Level Security for user-owned records.

Examples:
- Users can access their own attempts.
- Users can access their own mistakes.
- Users can access their own private files.
- Group members can access permitted group content.
- Only authorised group roles can perform administrative actions.

### File security
- Private storage buckets by default.
- File-size limits.
- MIME-type validation.
- Secure access policies.
- Avoid public file URLs for private student material.

### Group safety
- Private groups by default.
- Membership-based access.
- Reporting and blocking functionality.
- Moderation controls.
- Restricted messaging defaults.

### Data minimisation
- Do not collect unnecessary personal details.
- Do not expose exact student locations.
- Provide account deletion and data-management options.
- Avoid collecting information unrelated to exam preparation.

## 12. Offline Architecture

Offline functionality should be introduced after the online core is stable.

Potential implementation:
- Local database using SQLite.
- Cached syllabus and resource metadata.
- Downloaded authorised or student-owned documents.
- Locally stored flashcards.
- Local mistake recording.
- Pending-operation queue.

When connectivity returns:
1. Detect queued operations.
2. Authenticate the user.
3. Upload pending changes.
4. Resolve conflicts using explicit rules.
5. Confirm successful synchronisation.
6. Preserve unsynchronised data if a sync fails.

Avoid silently overwriting student data.

## 13. Performance and Reliability

- Paginate resource and attempt history.
- Index frequently queried foreign keys.
- Avoid loading entire student histories on dashboard startup.
- Lazy-load large PDFs.
- Compress and validate uploaded images.
- Use optimistic UI only where rollback is safe.
- Handle unavailable AI services gracefully.
- Provide loading, empty and error states for all major screens.

## 14. Testing Strategy

### Unit tests
- Mistake classification.
- Revision priority logic.
- Score calculations.
- Attempt state transitions.
- Input validation.

### Integration tests
- Authentication.
- Database access.
- Row Level Security.
- File uploads.
- Attempt submission.
- Mistake creation.
- Group membership permissions.

### End-to-end tests
- Register and onboard.
- Select a subject.
- Open a paper.
- Complete an attempt.
- Record a score.
- Record a mistake.
- View a recommendation.

### Manual testing
- Mobile screen sizes.
- PDF rendering.
- Slow network connections.
- Offline changes.
- Authentication expiry.
- AI provider failure.

## 15. Deployment Strategy

**Web:** Deploy Next.js on Vercel.

**Backend:** Supabase hosted project.

**Mobile:** Expo development builds and EAS Build for Android/iOS distribution.

**Database changes:** Use version-controlled Supabase migrations.

**Environments:**
- Development.
- Staging.
- Production.

Never use production student data for casual development or testing.

## 16. Implementation Order

1. Establish monorepo and shared types.
2. Configure Supabase and authentication.
3. Build onboarding and subject selection.
4. Implement resource metadata and library.
5. Build PDF viewer and attempt workflow.
6. Implement score recording.
7. Implement Mistake Intelligence.
8. Implement topic progress.
9. Add dashboard analytics.
10. Add AI marking.
11. Add revision and flashcards.
12. Add Study Groups.
13. Add offline functionality.
14. Expand mobile functionality.

**Architecture decision:** Build a reliable modular monolith first. Do not introduce microservices, complex event infrastructure or unnecessary backend abstractions for the initial release.
