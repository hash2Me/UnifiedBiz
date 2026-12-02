import { useNavigate } from 'react-router-dom';
import { ShieldAlert, Compass } from 'lucide-react';
import { Button, Card, EmptyState } from '../components/ui/index.ts';

export function NoPermissionPage() {
  const navigate = useNavigate();
  return (
    <Card>
      <EmptyState
        icon={<ShieldAlert size={24} />}
        title="Access Restricted"
        description="Your assigned role does not include permission to view or modify this module."
        action={<Button onClick={() => navigate('/')}>Return to Dashboard</Button>}
      />
    </Card>
  );
}

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <Card>
      <EmptyState
        icon={<Compass size={24} />}
        title="Page Not Found"
        description="The requested screen does not exist or may have been moved."
        action={<Button onClick={() => navigate('/')}>Go to Dashboard</Button>}
      />
    </Card>
  );
}
