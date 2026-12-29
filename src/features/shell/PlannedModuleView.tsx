import { ArrowRight, Clock } from 'lucide-react';
import { APP_ROUTES, type AppRouteDefinition } from '../../config/navigation';
import { useRouter } from '../../lib/router';
import { Alert, Badge, Button, Card, EmptyState, PageHeader } from '../../components/ui';
import { NavIcon } from '../../components/layout/NavIcon';

export function PlannedModuleView({ route }: { route: AppRouteDefinition }) {
  const { navigate } = useRouter();

  return (
    <div>
      <PageHeader
        title={route.label}
        description={route.description}
        breadcrumbs={[
          { label: route.sectionLabel, onClick: () => navigate('/') },
          { label: route.label },
        ]}
        actions={<Badge variant="accent">{route.plannedPhase}</Badge>}
      />

      <div className="space-y-6">
        <Alert
          variant="info"
          title="Coming in a later build phase"
          description={`This module is part of the PaperPilot shell and is scheduled for implementation in ${route.plannedPhase}. No placeholder metrics or mock controls are shown here.`}
          action={
            <Button variant="secondary" size="sm" onClick={() => navigate('/settings')}>
              Appearance & UI Kit
            </Button>
          }
        />

        <EmptyState
          icon={<NavIcon name={route.icon} className="h-5 w-5" />}
          badge={
            <Badge variant="neutral">
              <Clock className="h-3 w-3" aria-hidden="true" />
              <span>Scheduled · {route.plannedPhase}</span>
            </Badge>
          }
          title={`${route.label} workspace not yet active`}
          description={route.description}
          actions={
            <>
              <Button
                variant="primary"
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={() => navigate('/settings')}
              >
                Inspect Design System
              </Button>
              <Button variant="ghost" onClick={() => navigate('/profile')}>
                Account & Connection
              </Button>
            </>
          }
        />

        <Card>
          <h2 className="text-sm font-semibold text-[var(--pp-text-primary)]">
            Where {route.label} fits in the PaperPilot loop
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--pp-text-secondary)]">
            Find a resource → attempt a paper → record a result → identify mistakes → connect
            mistakes to syllabus topics → receive a justified revision action → practise again →
            track improvement.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {APP_ROUTES.filter((r) => r.path !== route.path)
              .slice(0, 5)
              .map((peer) => (
                <Button
                  key={peer.path}
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate(peer.path)}
                >
                  {peer.label}
                </Button>
              ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
