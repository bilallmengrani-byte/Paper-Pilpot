# PaperPilot
**Product Requirements Document (PRD) — Version 1.0**

**Tagline:** Prepare smarter. Understand better. Perform confidently.

**Product type:** Free, cross-platform Cambridge exam-preparation ecosystem  
**Initial audience:** Cambridge IGCSE and O-Level students  
**Platforms:** Web, Android and iOS  
**Business model:** Free to students  
**Status:** Product definition

---

## 1. Product Vision

PaperPilot is a free exam-preparation platform designed to help Cambridge IGCSE and O-Level students organise their preparation, practise effectively, understand their mistakes and improve their performance.

Most past-paper platforms focus on providing access to examination papers. PaperPilot goes further by connecting the entire preparation process:

**Find a paper → Attempt it → Evaluate performance → Understand mistakes → Revise weak topics → Practise again → Track improvement.**

The goal is to turn disconnected study activities into one continuous learning system.

## 2. Problem Statement

Students preparing for Cambridge examinations often rely on several disconnected resources:

- Past-paper websites for examination papers.
- PDF viewers or printed copies for attempting questions.
- Mark schemes for checking answers.
- Notes and videos for revising concepts.
- Spreadsheets or notebooks for tracking mistakes.
- Separate calendars for revision planning.

This creates several problems:

1. Students struggle to identify their recurring weaknesses.
2. Mistakes are often checked once and then forgotten.
3. Revision planning is not always based on actual performance.
4. Progress across topics and subjects is difficult to measure.
5. Students lack a central place to manage their preparation.

PaperPilot aims to bring these activities together.

## 3. Target Audience

### Primary users

Cambridge IGCSE and O-Level students who:

- Prepare for multiple subjects.
- Regularly practise past papers.
- Need help identifying weak topics.
- Want to organise their revision.
- Prefer a single platform for exam preparation.

### Secondary users

- Students studying independently.
- Study groups preparing for the same examinations.
- Students who want to track their progress over time.

The initial product will focus on students rather than teachers or schools.

## 4. Product Principles

1. **Free first:** Core preparation features must remain usable without payment.
2. **AI is optional:** The platform must remain useful when AI services are unavailable.
3. **Student-controlled:** Students should understand and control their study data.
4. **Evidence-based progress:** Mastery should reflect repeated performance, not arbitrary completion percentages.
5. **Simple navigation:** Important actions should be easy to find.
6. **Cross-platform consistency:** Web and mobile should share the same core experience.
7. **Responsible content:** Only original, licensed, authorised or user-provided examination material may be hosted.

## 5. Feature Requirements

### A. Account and Onboarding

**Purpose:** Create a personalised preparation environment.

Requirements:
- Email registration and login.
- Password recovery.
- Student profile.
- Board selection.
- Qualification and syllabus selection.
- Subject selection.
- Examination date configuration.
- Daily or weekly revision goals.
- Preferences and notification settings.
- Account synchronisation across devices.

**Acceptance criteria:**
- A student can create an account and configure their subjects.
- Their settings persist after signing out.
- They can update their subjects and examination dates later.

### B. Past Paper Library

**Purpose:** Help students organise and access examination resources.

Requirements:
- Browse by subject.
- Filter by year, session, variant and component.
- Search by paper code.
- Distinguish question papers, mark schemes and examiner reports.
- Bookmark resources.
- Maintain recently accessed resources.
- Track whether a paper has been attempted.
- Create personal collections.
- Import student-owned PDFs.
- Link to authorised external resources.
- Identify syllabus compatibility where reliable metadata exists.

**Important content restriction:** PaperPilot must not scrape or redistribute copyrighted Cambridge examination PDFs without permission. The initial implementation should use authorised links, permitted metadata and student-owned uploads.

**Acceptance criteria:**
- Students can find resources using filters.
- Students can bookmark and organise resources.
- Imported files remain private to their owners.
- Unavailable resources do not produce broken or misleading links.

### C. Exam Simulator

**Purpose:** Recreate a structured examination practice experience.

Requirements:
- Select a paper and configure an attempt.
- Display examination instructions and duration.
- Provide a PDF or document viewing area.
- Provide an answer workspace.
- Navigate between questions.
- Mark questions for review.
- Track time remaining.
- Autosave answers.
- Submit and review attempts.
- Record marks manually.
- Maintain attempt history.

**Future enhancements:**
- Structured question interfaces.
- Interactive MCQ examination mode.
- More advanced marking integrations.

**Acceptance criteria:**
- A student can begin, pause where appropriate, resume and submit an attempt.
- Answers are not lost during ordinary navigation or refresh.
- Submitted attempts remain accessible in history.
- Time and score information are stored accurately.

### D. Mistake Intelligence

**Purpose:** Make every mistake useful for future revision.

This is PaperPilot's central differentiator.

Students can record mistakes and connect them to specific syllabus topics.

Mistake categories:
- Conceptual misunderstanding.
- Incorrect terminology.
- Misreading the question.
- Weak explanation.
- Calculation error.
- Incomplete answer.
- Time management.
- Careless error.

Requirements:
- Record a mistake against an attempt.
- Associate it with a subject and syllabus topic.
- Add a personal explanation or note.
- Identify recurring mistake categories.
- Track whether a mistake has been addressed.
- Recommend relevant revision.
- Show improvement over time.

The system must distinguish between:
- Mistakes explicitly reported by students.
- Mistakes suggested by an AI assistant.
- Mistakes automatically identified through deterministic checks.

These must never be presented as equally certain.

**Acceptance criteria:**
- Students can record and edit mistakes.
- Mistakes appear in their learning history.
- Recurring patterns can be identified from recorded data.
- Students can mark mistakes as reviewed or resolved.
- Recommendations can be traced back to the underlying mistakes.

### E. AI Marking Assistant

**Purpose:** Help students understand the quality of their answers.

Requirements:
- Accept typed answers.
- Support image-based answer submission.
- Support PDF-based submissions where technically practical.
- Compare answers against an authorised mark scheme supplied by the student or another permitted source.
- Suggest potential marks.
- Highlight missing points.
- Explain possible improvements.
- Provide a stronger example answer where appropriate.
- Store previous feedback.
- Communicate uncertainty.

**Important limitations:**
- AI feedback is not official Cambridge marking.
- Suggested marks must be labelled as estimates.
- The system must not invent mark-scheme points.
- If the reference material is missing or unclear, the assistant must say so.
- Students must be able to use manual marking instead.

### F. Syllabus and Topic Mastery

**Purpose:** Give students a structured overview of their learning.

Requirements:
- Subject-specific syllabus organisation.
- Topics and subtopics.
- Completion tracking.
- Confidence ratings.
- Practice history.
- Mistake history.
- Topic-level performance.
- Links to revision resources.
- Topic recommendations.

Mastery should use multiple signals, including:
- Recent practice accuracy.
- Number of attempts.
- Recurring mistakes.
- Student confidence.
- Recency of practice.

A topic should not be considered mastered simply because a student marks it complete.

### G. Smart Revision Planner

**Purpose:** Turn preparation goals into manageable study sessions.

Requirements:
- Examination timetable.
- Subject-specific goals.
- Topic priorities.
- Revision sessions.
- Session completion tracking.
- Missed-session rescheduling.
- Calendar view.
- Reminders.
- Study consistency tracking.

Recommendations should prioritise topics based on examination proximity, performance and student goals.

### H. Examiner Insights

**Purpose:** Help students understand examination expectations.

Requirements:
- Command-word explanations.
- Answer-structure guidance.
- Common examination mistakes.
- Topic-specific advice.
- Searchable insights.
- Links to relevant source material.

Only original, licensed or otherwise authorised content should be reproduced. Summaries and references must not imply that PaperPilot is an official Cambridge product.

### I. Performance Analytics

**Purpose:** Show meaningful academic progress.

Requirements:
- Subject-level performance.
- Paper score history.
- Topic accuracy.
- Mistake frequency.
- Time-management trends.
- Revision consistency.
- Attempt history.
- Topic mastery indicators.

Do not generate unsupported predicted grades or guarantee examination outcomes.

### J. Flashcards and Spaced Repetition

Requirements:
- Create personal flashcards.
- Organise cards into decks.
- Create cards from recorded mistakes.
- Schedule reviews.
- Record confidence.
- Track review history.
- Provide daily review goals.

### K. Study Groups

**Purpose:** Help students study collaboratively.

Requirements:
- Create private groups.
- Join using invitation codes.
- Select group subjects.
- Share study goals.
- Schedule study sessions.
- Create group challenges.
- Share flashcard decks.
- Post announcements.
- View appropriate group progress.
- Manage group roles.
- Report inappropriate content.
- Block or remove users where appropriate.

Safety requirements:
- Private groups by default.
- No public exposure of student information.
- Restrict direct messaging by default.
- Provide reporting and moderation controls.
- Minimise collection of personal information.

### L. MCQ Practice

Requirements:
- Subject and topic filters.
- Timed quizzes.
- Immediate or end-of-quiz feedback.
- Explanations.
- Incorrect-answer history.
- Retry functionality.
- Performance statistics.

Questions must be original, licensed or otherwise authorised.

### M. Revision Resources

Requirements:
- Personal notes.
- Formula sheets.
- Bookmarks.
- Saved PDFs.
- Resource collections.
- Search.
- Subject and topic organisation.

### N. Offline Mode

Requirements:
- Access saved papers.
- Read saved notes.
- Review downloaded flashcards.
- Access syllabus checklists.
- Record mistakes offline.
- Queue supported changes for synchronisation.

Offline limitations:
- AI marking requires connectivity.
- Live group features require connectivity.
- Data synchronisation must handle conflicts safely.

## 6. User Journey

**Primary preparation journey:**

1. Student creates an account.
2. Student selects subjects and syllabuses.
3. Dashboard displays preparation overview.
4. Student finds a paper.
5. Student attempts the paper using the simulator.
6. Student records their score.
7. Student identifies mistakes.
8. Mistakes are connected to syllabus topics.
9. PaperPilot highlights recurring weaknesses.
10. Student receives revision recommendations.
11. Student revises and practises again.
12. Performance history shows whether the weaknesses are improving.

## 7. Navigation Structure

### Web application

**Overview**
- Dashboard

**Study**
- Papers
- Exam Simulator
- Syllabus and Resources
- Flashcards and MCQs

**Improve**
- Mistake Intelligence
- AI Marking
- Revision Planner
- Analytics

**Community**
- Study Groups

**Account**
- Profile
- Settings
- Notifications

### Mobile application

Bottom navigation:
- Home
- Study
- Practice
- Groups
- Profile

Additional features should be accessible through contextual menus and secondary navigation.

## 8. MVP Scope — Cosmo Hacks

The full product is the long-term vision. The competition version must prioritise a functional end-to-end experience.

### P0 — Essential
- Authentication.
- Subject onboarding.
- Dashboard.
- Paper library with permitted resources.
- PDF viewing and student-owned PDF import.
- Basic exam attempt tracking.
- Manual score recording.
- Mistake recording.
- Topic association.
- Basic mistake analytics.

### P1 — Important
- Syllabus topic tracking.
- Revision recommendations.
- AI marking demonstration.
- Performance analytics.
- Flashcards.

### P2 — Expansion
- Study Groups.
- Group challenges.
- Full revision planner.
- Advanced spaced repetition.
- Rich offline synchronisation.
- Advanced mobile functionality.

**MVP success criterion:** A student can complete a practice attempt, record their result, identify mistakes, connect them to topics and receive a useful next revision action.

That complete journey is more important than having fourteen unfinished modules.

## 9. Success Metrics

Product metrics:
- Account registration completion.
- Number of practice attempts.
- Percentage of attempts with recorded scores.
- Mistakes recorded per attempt.
- Percentage of mistakes reviewed.
- Revision recommendations completed.
- Returning student activity.
- Student-reported usefulness.

Do not optimise for meaningless metrics such as raw page views alone.

## 10. Non-Goals

The initial product will not:
- Claim official Cambridge affiliation.
- Replace teachers or official marking.
- Guarantee grades.
- Redistribute copyrighted papers without permission.
- Require AI for core functionality.
- Implement every planned module before the first release.
- Use public student profiles as a default.

## 11. Product Roadmap

**Phase 1 — Foundation**  
Authentication, onboarding, database, dashboard and design system.

**Phase 2 — Core Study**  
Paper library, resource management, PDF viewer and exam simulator.

**Phase 3 — Learning Intelligence**  
Mistake recording, topic association, mastery and recommendations.

**Phase 4 — Assistance**  
AI marking, flashcards and analytics.

**Phase 5 — Community**  
Study Groups, shared goals and collaborative revision.

**Phase 6 — Cross-platform Expansion**  
Mobile applications, offline support and synchronisation improvements.

---

**Product principle:** PaperPilot should not merely help students find more papers. It should help them learn from every paper they attempt.
