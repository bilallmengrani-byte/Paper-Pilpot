import { Compass } from 'lucide-react';
import { useRouter } from '../../lib/router';
import { Button, EmptyState, PageHeader } from '../../components/ui';

export function NotFoundView({ pathname }: { pathname: string }) {
  const { navigate } = useRouter();

  return (
    <div>
      <PageHeader
        title="Page not found"
        description="The requested route does not match any module in PaperPilot."
        breadcrumbs={[{ label: 'PaperPilot', onClick: () => navigate('/') }, { label: '404' }]}
      />

      <EmptyState
        icon={<Compass className="h-5 w-5" />}
        title="We could not find that page"
        description={`No screen exists at "${pathname}". Return to the Dashboard or choose a section from the navigation menu.`}
        actions={
          <Button variant="primary" onClick={() => navigate('/')}>
            Back to Dashboard
          </Button>
        }
      />
    </div>
  );
}
