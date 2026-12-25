import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

export function ForbiddenPage() {
  return (
    <main className="auth-page">
      <div className="auth-card" style={{ textAlign: 'center' }}>
        <ShieldAlert size={40} color="#b91c1c" style={{ marginBottom: '0.75rem' }} />
        <h1 className="page-title" style={{ marginBottom: '0.5rem' }}>403 — Access Denied</h1>
        <p className="muted" style={{ marginBottom: '1.25rem' }}>
          You do not have permission to view this page.
        </p>
        <Link to="/events" className="btn btn-primary">
          Back to CampusConnect
        </Link>
      </div>
    </main>
  );
}
