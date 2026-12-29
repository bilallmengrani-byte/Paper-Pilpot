import { useMemo, useState } from 'react';
import {
  buildTopicTree,
  computeDaysUntilExam,
  type TopicTreeNode,
  type UserSubject,
} from '@paperpilot/shared';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  FolderTree,
  RefreshCw,
  Settings,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  PageHeader,
  SkeletonCard,
} from '../../components/ui';
import { useAcademic } from '../../lib/academic';
import { useAuth } from '../../lib/auth';
import { useRouter } from '../../lib/router';

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function renderTopicPreview(nodes: TopicTreeNode[], depth = 0) {
  return (
    <ul className={depth === 0 ? 'space-y-1.5' : 'mt-1 space-y-1 pl-4'}>
      {nodes.slice(0, 6).map((node) => (
        <li key={node.topic.id} className="text-xs text-[var(--pp-text-secondary)]">
          <span className="font-medium text-[var(--pp-text-primary)]">{node.topic.title}</span>
          {node.children.length > 0 && renderTopicPreview(node.children, depth + 1)}
        </li>
      ))}
      {nodes.length > 6 && (
        <li className="text-xs text-[var(--pp-text-muted)] tabular-nums">
          + {nodes.length - 6} more topics
        </li>
      )}
    </ul>
  );
}

export function DashboardView() {
  const { navigate } = useRouter();
  const { profile, dbConnected } = useAuth();
  const { userSubjects, topics, loading, error, reloadAcademicData } = useAcademic();
  const [expandedSubjectId, setExpandedSubjectId] = useState<string | null>(null);

  const nextExamInfo = useMemo(() => {
    let nearest: { subject: UserSubject; days: number } | null = null;
    for (const subject of userSubjects) {
      const days = computeDaysUntilExam(subject.examDate);
      if (days !== null && days >= 0) {
        if (!nearest || days < nearest.days) {
          nearest = { subject, days };
        }
      }
    }
    return nearest;
  }, [userSubjects]);

  const linkedSyllabusesCount = useMemo(
    () => userSubjects.filter((item) => Boolean(item.syllabusId)).length,
    [userSubjects],
  );

  const greetingName = profile?.displayName ? `, ${profile.displayName}` : '';

  return (
    <div>
      <PageHeader
        title={`${getTimeGreeting()}${greetingName}`}
        description={
          profile
            ? `${profile.board} · ${profile.qualification} · Preparation overview`
            : 'Your academic preparation overview'
        }
        breadcrumbs={[{ label: 'Overview' }, { label: 'Dashboard' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Settings className="h-4 w-4" />}
              onClick={() => navigate('/settings')}
            >
              Edit academic setup
            </Button>
            <Button
              variant="primary"
              size="sm"
              rightIcon={<ArrowRight className="h-4 w-4" />}
              onClick={() => navigate('/onboarding')}
            >
              {profile?.onboardingCompleted ? 'Run onboarding' : 'Resume setup'}
            </Button>
          </div>
        }
      />

      <div className="space-y-6">
        {dbConnected === false && (
          <Alert
            variant="warning"
            title="Cloud Firestore appears offline"
            description="Your academic configuration may be out of date until connectivity is restored."
          />
        )}

        {profile && !profile.onboardingCompleted && (
          <Alert
            variant="info"
            title="Finish your guided academic setup"
            description={`You are currently on step ${profile.onboardingStep} of 6. Complete onboarding to lock in your board, subjects, syllabus versions, and daily goal.`}
            action={
              <Button variant="primary" size="sm" onClick={() => navigate('/onboarding')}>
                Resume onboarding
              </Button>
            }
          />
        )}

        {error && (
          <Alert
            variant="danger"
            title="Could not load configured subjects"
            description={error}
            action={
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() => void reloadAcademicData()}
              >
                Retry
              </Button>
            }
          />
        )}

        {/* Primary KPI strip (strictly persisted configuration data) */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[var(--pp-text-muted)]">
                  Next scheduled exam
                </p>
                <p className="mt-2 text-2xl font-semibold text-[var(--pp-text-primary)] tabular-nums">
                  {nextExamInfo
                    ? nextExamInfo.days === 0
                      ? 'Today'
                      : `${nextExamInfo.days} ${nextExamInfo.days === 1 ? 'day' : 'days'}`
                    : 'Not scheduled'}
                </p>
                <p className="mt-1 text-xs text-[var(--pp-text-secondary)] tabular-nums">
                  {nextExamInfo
                    ? `${nextExamInfo.subject.subjectCode} · ${nextExamInfo.subject.examDate}`
                    : 'Add optional exam dates in Settings'}
                </p>
              </div>
              <Calendar className="h-4 w-4 shrink-0 text-[var(--pp-accent)]" aria-hidden="true" />
            </div>
          </Card>

          <Card>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[var(--pp-text-muted)]">
                  Configured subjects
                </p>
                <p className="mt-2 text-2xl font-semibold text-[var(--pp-text-primary)] tabular-nums">
                  {userSubjects.length}
                </p>
                <p className="mt-1 text-xs text-[var(--pp-text-secondary)] tabular-nums">
                  {linkedSyllabusesCount} with syllabus version linked
                </p>
              </div>
              <BookOpen className="h-4 w-4 shrink-0 text-[var(--pp-accent)]" aria-hidden="true" />
            </div>
          </Card>

          <Card>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[var(--pp-text-muted)]">
                  Daily revision goal
                </p>
                <p className="mt-2 text-2xl font-semibold text-[var(--pp-text-primary)] tabular-nums">
                  {profile?.dailyGoalMinutes ?? 45} min
                </p>
                <p className="mt-1 text-xs text-[var(--pp-text-secondary)]">
                  {profile?.board ?? 'Cambridge International'} ·{' '}
                  {profile?.qualification ?? 'IGCSE'}
                </p>
              </div>
              <Clock className="h-4 w-4 shrink-0 text-[var(--pp-accent)]" aria-hidden="true" />
            </div>
          </Card>
        </div>

        {/* Configured Subjects */}
        <section aria-labelledby="dashboard-subjects-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2
                id="dashboard-subjects-heading"
                className="text-lg font-semibold text-[var(--pp-text-primary)]"
              >
                Your Subjects
              </h2>
              <p className="text-xs text-[var(--pp-text-secondary)]">
                Subjects, syllabus versions, and examination timelines persisted in your Firestore
                profile.
              </p>
            </div>
            {userSubjects.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
                onClick={() => navigate('/settings')}
              >
                Manage subjects
              </Button>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : userSubjects.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="No subjects configured yet"
              description="Configure your board, qualification, subjects, and optional examination dates to anchor papers, attempts, and Mistake Intelligence."
              actions={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button variant="primary" size="sm" onClick={() => navigate('/onboarding')}>
                    Start Guided Onboarding
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => navigate('/settings')}>
                    Configure in Settings
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {userSubjects.map((enrollment) => {
                const daysLeft = computeDaysUntilExam(enrollment.examDate);
                const syllabusTopics = enrollment.syllabusId
                  ? topics.filter(
                      (t) =>
                        t.syllabusId === enrollment.syllabusId &&
                        t.subjectId === enrollment.subjectId,
                    )
                  : [];
                const topicTree = buildTopicTree(syllabusTopics);
                const isExpanded = expandedSubjectId === enrollment.id;

                return (
                  <Card key={enrollment.id}>
                    <CardHeader>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-medium text-[var(--pp-accent)] tabular-nums">
                            {enrollment.subjectCode}
                          </span>
                          <CardTitle className="truncate">{enrollment.subjectName}</CardTitle>
                          {enrollment.isSampleData && (
                            <Badge variant="warning">Development Example</Badge>
                          )}
                        </div>
                        <CardDescription className="mt-1 tabular-nums">
                          {enrollment.board} · {enrollment.qualification} ·{' '}
                          {enrollment.syllabusCode
                            ? `${enrollment.syllabusCode} (${enrollment.syllabusVersion ?? 'Version set'})`
                            : 'Syllabus version not set'}
                        </CardDescription>
                      </div>
                    </CardHeader>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pp-border)] pt-3 text-xs">
                      <div className="space-x-2 text-[var(--pp-text-secondary)] tabular-nums">
                        <span>
                          {enrollment.examDate
                            ? `Exam: ${enrollment.examDate}${
                                enrollment.examSession ? ` (${enrollment.examSession})` : ''
                              }`
                            : 'Exam date not set'}
                        </span>
                        {daysLeft !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[var(--pp-text-primary)]">
                              {daysLeft > 0
                                ? `${daysLeft}d remaining`
                                : daysLeft === 0
                                  ? 'Exam today'
                                  : 'Past date'}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {syllabusTopics.length > 0 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            leftIcon={<FolderTree className="h-3.5 w-3.5" />}
                            onClick={() => setExpandedSubjectId(isExpanded ? null : enrollment.id)}
                          >
                            {isExpanded
                              ? 'Hide topics'
                              : `${syllabusTopics.length} ${
                                  syllabusTopics.length === 1 ? 'topic' : 'topics'
                                }`}
                          </Button>
                        )}
                      </div>
                    </div>

                    {isExpanded && topicTree.length > 0 && (
                      <div className="mt-3 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] p-3">
                        <p className="mb-2 text-[11px] font-medium text-[var(--pp-text-muted)] uppercase">
                          Topic Hierarchy Preview
                        </p>
                        {renderTopicPreview(topicTree)}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* Honest module status without fabricated study stats */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Connected Learning Loop</CardTitle>
              <CardDescription>
                Your configured subjects above are ready to feed Past Papers, Exam Simulator,
                Mistake Intelligence, and Topic Mastery as upcoming phases are activated.
              </CardDescription>
            </div>
            <Badge variant="neutral">Phase 05 Active</Badge>
          </CardHeader>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => navigate('/papers')}>
              Papers (Next Phase)
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/mistakes')}>
              Mistake Intelligence
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/syllabus')}>
              Syllabus &amp; Resources
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
