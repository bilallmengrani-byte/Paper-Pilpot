# PaperPilot
**UI/UX Specification — Version 1.0**

## 1. Design Vision

PaperPilot should feel like a polished, modern educational SaaS product.

The interface should communicate:
- Clarity.
- Focus.
- Organisation.
- Progress.
- Reliability.

It should not look like a traditional school portal or a generic AI dashboard.

The experience should make exam preparation feel organised without overwhelming students with too many controls.

## 2. Design Direction

**Visual direction:** Modern academic productivity platform.

**Primary theme:** Dark navy and slate with restrained blue accents.

**Secondary theme:** Light mode.

**Design characteristics:**
- Clean layouts.
- Strong visual hierarchy.
- Subtle borders.
- Restrained shadows.
- Consistent spacing.
- Clear typography.
- Rounded but not excessively rounded components.
- Minimal decorative gradients.
- Functional animations.

Avoid:
- Excessive glassmorphism.
- Bright gradients everywhere.
- Too many dashboard cards.
- Tiny text.
- Overly colourful charts.
- Unnecessary animations.
- Cluttered navigation.

## 3. Colour System

### Dark theme

| Token | Value | Usage |
|---|---|---|
| Background | `#0B0D10` | Main application background |
| Surface | `#11151B` | Main cards and panels |
| Elevated surface | `#1B2230` | Popovers and elevated sections |
| Primary text | `#F2F2F2` | Main text |
| Secondary text | `#A7ABB3` | Supporting text |
| Muted text | `#737B87` | Metadata |
| Primary accent | `#6C8DFF` | Main actions and links |
| Border | `#252C37` | Dividers and card borders |
| Success | `#36B37E` | Positive status |
| Warning | `#E5AA50` | Warnings |
| Danger | `#E46D72` | Errors and destructive actions |

### Light theme

| Token | Value | Usage |
|---|---|---|
| Background | `#F7F8FA` | Main background |
| Surface | `#FFFFFF` | Cards and panels |
| Elevated surface | `#F0F2F6` | Secondary sections |
| Primary text | `#161B24` | Main text |
| Secondary text | `#626B78` | Supporting text |
| Primary accent | `#4569E8` | Main actions |
| Border | `#E2E6ED` | Dividers |

All text and interactive elements must maintain accessible contrast.

## 4. Typography

Recommended typeface: **Inter**.

Hierarchy:

| Element | Suggested size |
|---|---:|
| Main page title | 28–32 px |
| Section heading | 20–24 px |
| Card heading | 16–18 px |
| Body text | 14–16 px |
| Supporting text | 12–14 px |
| Metadata | 11–12 px |

Use font weight to establish hierarchy rather than relying on large size differences.

Body text should remain comfortably readable on mobile.

## 5. Layout System

### Web

- Fixed or collapsible left sidebar.
- Main content area.
- Optional contextual right panel.
- Responsive content width.
- Consistent page padding.

Recommended sidebar width:
- Expanded: approximately 240 px.
- Collapsed: approximately 72 px.

### Mobile

- Bottom navigation.
- Single-column content.
- Touch-friendly controls.
- Contextual menus.
- Full-screen examination workspace.
- Avoid desktop-style sidebars.

## 6. Navigation

### Desktop sidebar

```text
PAPERPILOT

OVERVIEW
  Dashboard

STUDY
  Papers
  Exam Simulator
  Syllabus & Resources
  Flashcards & MCQs

IMPROVE
  Mistake Intelligence
  AI Marking
  Revision Planner
  Analytics

COMMUNITY
  Study Groups

BOTTOM
  Settings
  Profile
```

The sidebar should remain consistent across primary screens.

### Mobile navigation

- Home
- Study
- Practice
- Groups
- Profile

Use icons with labels. Do not rely on icons alone for primary navigation.

## 7. Screen Specifications

### Screen 1 — Landing Page

**Purpose:** Explain PaperPilot and encourage registration.

Sections:
1. Navigation bar.
2. Hero section.
3. Product explanation.
4. Feature highlights.
5. Mistake Intelligence demonstration.
6. Platform preview.
7. Call to action.
8. Footer.

Hero message:

**Prepare smarter. Not harder.**

Supporting text:

A free Cambridge exam-preparation platform that helps you practise, understand your mistakes and improve with every attempt.

Primary action: Get Started.

Secondary action: Explore Features.

The page should show actual product screens rather than relying on generic illustrations.

### Screen 2 — Authentication

Screens:
- Sign up.
- Login.
- Password recovery.

Design:
- Focused central form.
- Minimal distractions.
- Clear validation.
- Password visibility control.
- Useful error messages.

### Screen 3 — Onboarding

A short guided process:

**Step 1:** Select examination board.

**Step 2:** Select qualification.

**Step 3:** Select subjects.

**Step 4:** Select syllabus versions where available.

**Step 5:** Add examination dates.

**Step 6:** Set revision goals.

Use a progress indicator and allow users to return to previous steps.

Do not ask for unnecessary personal information.

### Screen 4 — Dashboard

**Purpose:** Give students an immediate overview of their preparation.

Recommended layout:

Top section:
- Greeting.
- Current examination countdown where configured.
- Quick actions.

Main content:
- Subject overview.
- Recent attempts.
- Weak topics.
- Upcoming revision.
- Recent activity.

Example layout:

```text
--------------------------------------------------
Good evening                         Search  Profile
Your preparation overview
--------------------------------------------------
[ Days until exam ] [ Papers attempted ] [ Topics to review ]

YOUR SUBJECTS
[ Mathematics ] [ Computer Science ] [ Physics ]

NEEDS ATTENTION
Topic: Boolean Logic
Reason: Repeated mistakes in recent attempts
[Review topic]

CONTINUE PREPARING
Recent paper | Last attempt | Score

UPCOMING REVISION
Today's planned sessions
--------------------------------------------------
```

Avoid presenting too many statistics simultaneously.

### Screen 5 — Paper Library

**Purpose:** Find and organise examination resources.

Layout:
- Page title.
- Search bar.
- Filter controls.
- Subject navigation.
- Resource list.
- Bookmark controls.

Filters:
- Subject.
- Year.
- Session.
- Variant.
- Component.
- Resource type.

Each resource item should show:
- Paper title.
- Subject.
- Year/session.
- Component.
- Resource type.
- Availability.
- Attempt status.

Provide clear actions for opening an authorised link or importing a personal PDF.

### Screen 6 — PDF Viewer

**Purpose:** Provide a focused examination resource experience.

Features:
- PDF pages.
- Zoom controls.
- Page navigation.
- Download where permitted.
- Full-screen viewing.
- Resource information.

On desktop, use a two-column layout when appropriate.

On mobile, prioritise the document and use compact controls.

### Screen 7 — Exam Simulator

This is one of the most important screens.

**Desktop layout:**

```text
--------------------------------------------------
PaperPilot      Paper 2              00:54:32
--------------------------------------------------
Question Navigation | Question Workspace

[1] [2] [3]        Question 1
[4] [5] [6]        Question content

                    Answer workspace

                    [Flag for review]
                    [Save answer]

--------------------------------------------------
Previous                         Next Question
--------------------------------------------------
```

Requirements:
- Visible timer.
- Question navigation.
- Answer workspace.
- Save status.
- Review flags.
- Submit action.

The examination workspace should have minimal distractions.

Submission must require an intentional action and provide an appropriate confirmation.

### Screen 8 — Attempt Review

Show:
- Paper details.
- Recorded score.
- Total marks.
- Time spent.
- Question-level notes where available.
- Mistakes recorded.
- Topic associations.
- Next actions.

Primary action: Analyse mistakes.

Secondary action: Attempt another paper.

### Screen 9 — Mistake Intelligence

**Purpose:** Make recurring weaknesses understandable.

This screen should be one of PaperPilot's strongest visual experiences.

Main sections:

**Overview**
- Total recorded mistakes.
- Unresolved mistakes.
- Reviewed mistakes.
- Recurring categories.

**Weak topics**
- Topic name.
- Number of associated mistakes.
- Recent practice trend.
- Recommended action.

**Mistake history**
- Subject.
- Topic.
- Category.
- Date.
- Status.

Example:

```text
MISTAKE INTELLIGENCE

Your learning patterns

[ 18 Recorded ] [ 7 To Review ] [ 5 Resolved ]

RECURRING WEAKNESSES

Boolean Logic
Repeated conceptual mistakes
Suggested action: Revise truth tables and retry related questions.

Database Queries
Weak explanation structure
Suggested action: Practise structured responses.
```

Recommendations must explain why a topic has been prioritised.

### Screen 10 — AI Marking

**Purpose:** Provide structured feedback on student answers.

Layout:
- Select subject and question.
- Enter or upload answer.
- Provide reference material.
- Request feedback.
- View estimated marks.
- View missing points.
- View explanation.
- Save feedback.

Always display a visible disclaimer:

"AI-generated feedback is an estimate, not official Cambridge marking."

If reference material is unavailable, clearly state that reliable mark-scheme comparison cannot be performed.

### Screen 11 — Syllabus and Topic Mastery

Layout:
- Subject selector.
- Syllabus overview.
- Topic list.
- Topic progress.
- Confidence indicators.
- Related mistakes.
- Recommended revision.

A topic detail screen should show:
- Topic description.
- Subtopics.
- Student confidence.
- Practice history.
- Recorded mistakes.
- Saved resources.
- Revision actions.

Do not use a single completion percentage as the only indicator of mastery.

### Screen 12 — Revision Planner

Layout:
- Calendar.
- Today's sessions.
- Upcoming sessions.
- Subject filters.
- Priority topics.
- Completed sessions.

Each session should display:
- Topic.
- Subject.
- Planned duration.
- Priority.
- Completion status.

Missed sessions should be reschedulable without overwhelming the student with notifications.

### Screen 13 — Flashcards and MCQs

Flashcards:
- Clear question side.
- Reveal answer.
- Confidence selection.
- Next review information.

MCQs:
- Question.
- Answer options.
- Submit action.
- Explanation.
- Retry option.

Use large, touch-friendly controls on mobile.

### Screen 14 — Study Groups

Layout:
- My groups.
- Group overview.
- Shared goals.
- Upcoming sessions.
- Announcements.
- Shared decks.
- Member list.

Group controls:
- Invite.
- Leave.
- Report.
- Manage membership where authorised.

Private-by-default behaviour and safe communication settings must be reflected in the UI, not hidden in documentation.

### Screen 15 — Settings

Sections:
- Profile.
- Subjects.
- Syllabus preferences.
- Examination dates.
- Notifications.
- Appearance.
- Privacy.
- Data management.
- Account deletion.

## 8. Reusable Components

Build a consistent component library.

### Navigation
- Sidebar.
- Bottom navigation.
- Breadcrumbs.
- Page header.

### Data display
- Stat card.
- Subject card.
- Topic row.
- Resource row.
- Attempt history item.
- Progress indicator.
- Chart container.

### Inputs
- Search field.
- Dropdown.
- Date selector.
- File upload.
- Text input.
- Text area.

### Feedback
- Toast.
- Alert.
- Confirmation dialog.
- Empty state.
- Loading skeleton.
- Error state.

### Study-specific
- Exam timer.
- Question navigator.
- Answer editor.
- Mistake category selector.
- Topic selector.
- Flashcard.
- MCQ option.

## 9. Interaction and Motion

Use motion to communicate state changes.

Examples:
- Sidebar expansion.
- Tab transitions.
- Card hover states.
- Progress updates.
- Modal appearance.
- Flashcard flipping.

Animation should be subtle and fast.

Avoid:
- Long loading animations.
- Constant background motion.
- Excessive page transitions.
- Animations that interfere with examination practice.

Respect reduced-motion preferences.

## 10. Responsive Behaviour

### Desktop
- Expanded sidebar.
- Multi-column dashboard.
- Larger examination workspace.
- Optional contextual panels.

### Tablet
- Collapsible sidebar.
- Two-column layouts where appropriate.
- Simplified examination controls.

### Mobile
- Bottom navigation.
- Single-column content.
- Full-screen exam mode.
- Compact charts.
- Large touch targets.
- No horizontal overflow.

All important workflows must be usable on a phone.

## 11. Accessibility

- Semantic headings.
- Keyboard navigation.
- Visible focus states.
- Accessible form labels.
- Sufficient contrast.
- Screen-reader-friendly controls.
- Avoid communicating status through colour alone.
- Support text scaling.
- Respect reduced motion.

## 12. Empty, Loading and Error States

Every major feature needs all three.

Examples:

**Empty state:** "You haven't attempted a paper yet. Start your first practice session."

**Loading state:** Use skeleton placeholders rather than blank screens.

**Error state:** Explain what failed and provide a retry action where appropriate.

Never display fake progress or sample student statistics as real user data.

## 13. UI/UX Acceptance Criteria

A screen is ready when:
- It follows the design system.
- It works on desktop and mobile.
- It has loading, empty and error states.
- Interactive controls work.
- Text remains readable.
- Navigation is consistent.
- User data is displayed accurately.
- Accessibility basics are addressed.

## 14. Design Implementation Order

1. Design tokens.
2. Typography and spacing.
3. Sidebar and mobile navigation.
4. Buttons, inputs and reusable components.
5. Authentication.
6. Onboarding.
7. Dashboard.
8. Paper Library.
9. PDF Viewer.
10. Exam Simulator.
11. Attempt Review.
12. Mistake Intelligence.
13. Remaining modules.

**Final design principle:** PaperPilot should feel like one coherent product, not fourteen separate tools placed inside the same application.
