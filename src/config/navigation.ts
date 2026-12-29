export type NavSectionId = 'overview' | 'study' | 'improve' | 'community' | 'bottom';

export type NavIconName =
  | 'layout-dashboard'
  | 'file-text'
  | 'timer'
  | 'book-open'
  | 'layers'
  | 'target'
  | 'sparkles'
  | 'calendar'
  | 'bar-chart-3'
  | 'users'
  | 'settings'
  | 'user';

export interface AppRouteDefinition {
  path: string;
  label: string;
  shortLabel?: string;
  section: NavSectionId;
  sectionLabel: string;
  icon: NavIconName;
  description: string;
  plannedPhase: string;
  status: 'shell' | 'planned';
}

export const APP_ROUTES: AppRouteDefinition[] = [
  {
    path: '/',
    label: 'Dashboard',
    shortLabel: 'Home',
    section: 'overview',
    sectionLabel: 'Overview',
    icon: 'layout-dashboard',
    description:
      'Your preparation overview, active subjects, examination countdown, and topics requiring attention.',
    plannedPhase: 'Phase 04',
    status: 'planned',
  },
  {
    path: '/papers',
    label: 'Papers',
    shortLabel: 'Study',
    section: 'study',
    sectionLabel: 'Study',
    icon: 'file-text',
    description:
      'Browse authorised examination metadata, filter by year, session, variant, and import private student PDFs.',
    plannedPhase: 'Phase 05',
    status: 'planned',
  },
  {
    path: '/exam-simulator',
    label: 'Exam Simulator',
    section: 'study',
    sectionLabel: 'Study',
    icon: 'timer',
    description:
      'Distraction-free timed examination workspace with question navigation, review flags, and autosave.',
    plannedPhase: 'Phase 05',
    status: 'planned',
  },
  {
    path: '/syllabus',
    label: 'Syllabus & Resources',
    section: 'study',
    sectionLabel: 'Study',
    icon: 'book-open',
    description:
      'Structured Cambridge syllabus topics, subtopics, confidence tracking, and personal revision notes.',
    plannedPhase: 'Phase 06',
    status: 'planned',
  },
  {
    path: '/practice',
    label: 'Flashcards & MCQs',
    shortLabel: 'Practice',
    section: 'study',
    sectionLabel: 'Study',
    icon: 'layers',
    description:
      'Spaced-repetition flashcards created from mistakes alongside topic-filtered multiple choice practice.',
    plannedPhase: 'Phase 08',
    status: 'planned',
  },
  {
    path: '/mistakes',
    label: 'Mistake Intelligence',
    section: 'improve',
    sectionLabel: 'Improve',
    icon: 'target',
    description:
      'Categorise errors, connect mistakes to syllabus topics, detect recurring weaknesses, and review revision actions.',
    plannedPhase: 'Phase 06',
    status: 'planned',
  },
  {
    path: '/ai-marking',
    label: 'AI Marking',
    section: 'improve',
    sectionLabel: 'Improve',
    icon: 'sparkles',
    description:
      'Optional server-side mark estimate against student-supplied reference mark schemes with explicit uncertainty.',
    plannedPhase: 'Phase 07',
    status: 'planned',
  },
  {
    path: '/planner',
    label: 'Revision Planner',
    section: 'improve',
    sectionLabel: 'Improve',
    icon: 'calendar',
    description:
      'Evidence-based study schedule prioritised by exam proximity, weak topics, and daily goals.',
    plannedPhase: 'Phase 08',
    status: 'planned',
  },
  {
    path: '/analytics',
    label: 'Analytics',
    section: 'improve',
    sectionLabel: 'Improve',
    icon: 'bar-chart-3',
    description:
      'Score trends, topic accuracy, mistake pattern shifts, and study consistency without unsupported predictions.',
    plannedPhase: 'Phase 08',
    status: 'planned',
  },
  {
    path: '/groups',
    label: 'Study Groups',
    shortLabel: 'Groups',
    section: 'community',
    sectionLabel: 'Community',
    icon: 'users',
    description:
      'Private, invite-only collaborative groups with shared study goals, decks, and built-in safety controls.',
    plannedPhase: 'Phase 09',
    status: 'planned',
  },
  {
    path: '/settings',
    label: 'Settings',
    section: 'bottom',
    sectionLabel: 'Account',
    icon: 'settings',
    description:
      'Appearance preferences, design system controls, and upcoming account configuration options.',
    plannedPhase: 'Phase 03 & 04',
    status: 'shell',
  },
  {
    path: '/profile',
    label: 'Profile',
    shortLabel: 'Profile',
    section: 'bottom',
    sectionLabel: 'Account',
    icon: 'user',
    description: 'Authentication session status and student account identity controls.',
    plannedPhase: 'Phase 03 & 04',
    status: 'shell',
  },
];

export const SIDEBAR_SECTIONS: { id: NavSectionId; title?: string }[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'study', title: 'Study' },
  { id: 'improve', title: 'Improve' },
  { id: 'community', title: 'Community' },
  { id: 'bottom' },
];

export const MOBILE_BOTTOM_NAV_PATHS = [
  '/',
  '/papers',
  '/practice',
  '/groups',
  '/profile',
] as const;

export function normalizePath(pathname: string): string {
  if (!pathname || pathname === '/') {
    return '/';
  }
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function findRouteByPath(pathname: string): AppRouteDefinition | undefined {
  const normalized = normalizePath(pathname);
  return APP_ROUTES.find((route) => route.path === normalized);
}
