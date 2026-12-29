import { useState } from 'react';
import { Moon, Palette, Search, Sun } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  EmptyState,
  Input,
  PageHeader,
  Select,
  SkeletonCard,
  Table,
  Tabs,
  Textarea,
  Tooltip,
} from '../../components/ui';
import { useRouter } from '../../lib/router';
import { useTheme } from '../../lib/theme';

interface TokenSampleRow {
  token: string;
  dark: string;
  light: string;
  usage: string;
}

const TOKEN_ROWS: TokenSampleRow[] = [
  { token: '--pp-bg', dark: '#0B0D10', light: '#F7F8FA', usage: 'Main application background' },
  { token: '--pp-surface', dark: '#11151B', light: '#FFFFFF', usage: 'Primary panels and cards' },
  {
    token: '--pp-surface-elevated',
    dark: '#1B2230',
    light: '#F0F2F6',
    usage: 'Elevated surfaces and popovers',
  },
  { token: '--pp-accent', dark: '#6C8DFF', light: '#4569E8', usage: 'Primary actions and focus' },
  { token: '--pp-border', dark: '#252C37', light: '#E2E6ED', usage: 'Dividers and card borders' },
];

export function SettingsShellView() {
  const { navigate } = useRouter();
  const { theme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('appearance');
  const [sampleInput, setSampleInput] = useState('');
  const [sampleSelect, setSampleSelect] = useState('igcse');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);

  const handleLoadingDemo = () => {
    setLoadingDemo(true);
    window.setTimeout(() => setLoadingDemo(false), 900);
  };

  return (
    <div>
      <PageHeader
        title="Settings"
        description="Manage theme preferences and inspect the PaperPilot design system components."
        breadcrumbs={[{ label: 'Account', onClick: () => navigate('/') }, { label: 'Settings' }]}
        actions={<Badge variant="accent">Phase 03 Shell</Badge>}
      />

      <Tabs
        activeId={activeTab}
        onChange={setActiveTab}
        ariaLabel="Settings sections"
        items={[
          {
            id: 'appearance',
            label: 'Appearance & Tokens',
            content: (
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>Theme Preference</CardTitle>
                      <CardDescription>
                        Persisted locally in your browser. PaperPilot defaults to dark navy and
                        slate for extended study sessions.
                      </CardDescription>
                    </div>
                    <Badge variant="neutral">{theme === 'dark' ? 'Dark' : 'Light'}</Badge>
                  </CardHeader>

                  <div className="flex flex-wrap gap-3">
                    <Button
                      variant={theme === 'dark' ? 'primary' : 'secondary'}
                      leftIcon={<Moon className="h-4 w-4" />}
                      onClick={() => setTheme('dark')}
                      aria-pressed={theme === 'dark'}
                    >
                      Dark theme
                    </Button>
                    <Button
                      variant={theme === 'light' ? 'primary' : 'secondary'}
                      leftIcon={<Sun className="h-4 w-4" />}
                      onClick={() => setTheme('light')}
                      aria-pressed={theme === 'light'}
                    >
                      Light theme
                    </Button>
                  </div>
                </Card>

                <Table
                  caption="PaperPilot colour tokens"
                  rowKey={(row) => row.token}
                  rows={TOKEN_ROWS}
                  columns={[
                    {
                      key: 'token',
                      header: 'CSS Variable',
                      render: (row) => <span className="font-mono text-xs">{row.token}</span>,
                    },
                    {
                      key: 'dark',
                      header: 'Dark',
                      render: (row) => <span className="font-mono text-xs">{row.dark}</span>,
                    },
                    {
                      key: 'light',
                      header: 'Light',
                      render: (row) => <span className="font-mono text-xs">{row.light}</span>,
                    },
                    {
                      key: 'usage',
                      header: 'Usage',
                      render: (row) => (
                        <span className="text-[var(--pp-text-secondary)]">{row.usage}</span>
                      ),
                    },
                  ]}
                />
              </div>
            ),
          },
          {
            id: 'components',
            label: 'UI Component Library',
            content: (
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>Buttons, Badges & Tooltips</CardTitle>
                      <CardDescription>
                        Keyboard-focusable controls with hover, focus-visible, disabled, and loading
                        states.
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button variant="primary">Primary Action</Button>
                    <Button variant="secondary">Secondary</Button>
                    <Button variant="ghost">Ghost</Button>
                    <Button variant="danger">Danger</Button>
                    <Button variant="secondary" disabled>
                      Disabled
                    </Button>
                    <Button variant="primary" loading={loadingDemo} onClick={handleLoadingDemo}>
                      {loadingDemo ? 'Saving...' : 'Test Loading'}
                    </Button>
                    <Tooltip content="Opens an accessible confirmation modal">
                      <Button variant="secondary" onClick={() => setDialogOpen(true)}>
                        Open Dialog
                      </Button>
                    </Tooltip>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--pp-border)] pt-4">
                    <Badge variant="neutral">Neutral</Badge>
                    <Badge variant="accent">Accent</Badge>
                    <Badge variant="success">Resolved</Badge>
                    <Badge variant="warning">Needs Review</Badge>
                    <Badge variant="danger">High Priority</Badge>
                  </div>
                </Card>

                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>Form Controls</CardTitle>
                      <CardDescription>
                        Accessible labels, helper hints, and validation feedback.
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Input
                      label="Search input"
                      placeholder="Filter by syllabus code (e.g. 0580)"
                      leftAdornment={<Search className="h-4 w-4" />}
                      value={sampleInput}
                      onChange={(e) => setSampleInput(e.target.value)}
                      helperText="Supports paper codes and component filters."
                    />
                    <Select
                      label="Qualification"
                      value={sampleSelect}
                      onChange={(e) => setSampleSelect(e.target.value)}
                      options={[
                        { label: 'Cambridge IGCSE', value: 'igcse' },
                        { label: 'Cambridge O-Level', value: 'olevel' },
                      ]}
                      helperText="Used during student onboarding."
                    />
                    <Input
                      label="Validation state"
                      defaultValue="Invalid value"
                      error="Please enter a valid paper code."
                    />
                    <Input label="Disabled field" defaultValue="Read-only setting" disabled />
                  </div>
                  <div className="mt-4">
                    <Textarea
                      label="Notes textarea"
                      placeholder="Write a personal revision reflection..."
                      rows={3}
                    />
                  </div>
                </Card>

                <div className="space-y-3">
                  <Alert
                    variant="info"
                    title="Informational alert"
                    description="Uses icon and semantic text alongside border emphasis."
                  />
                  <Alert
                    variant="warning"
                    title="Estimate notice"
                    description="AI-generated feedback is always clearly separated from official mark schemes."
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <SkeletonCard />
                  <EmptyState
                    icon={<Palette className="h-5 w-5" />}
                    title="Empty state pattern"
                    description="Screens without student data display clear next steps rather than invented statistics."
                  />
                </div>
              </div>
            ),
          },
          {
            id: 'account',
            label: 'Subjects & Account',
            content: (
              <Alert
                variant="info"
                title="Profile preferences active; subjects arriving next"
                description="Edit your non-sensitive profile preferences (display name, board, qualification, timezone, daily goal) in Profile. Subject selection and examination dates arrive in the next phase."
                action={
                  <Button variant="secondary" size="sm" onClick={() => navigate('/profile')}>
                    Open Profile
                  </Button>
                }
              />
            ),
          },
        ]}
      />

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Example Confirmation Dialog"
        description="Press Escape or click outside to close. Focus returns to the trigger button."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => setDialogOpen(false)}>
              Confirm
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--pp-text-secondary)]">
          Modal dialogs are used for intentional actions such as submitting a practice paper or
          deleting account records.
        </p>
      </Dialog>
    </div>
  );
}
