import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export function NotFoundPage() {
  return (
    <main className="auth-page">
      <div className="auth-card" style={{ textAlign: 'center' }}>
        <Compass size={40} color="#1e1b6b" style={{ marginBottom: '0.75rem' }} />
        <h1 className="page-title" style={{ marginBottom: '0.5rem' }}>404 — Page Not Found</h1>
        <p className="muted" style={{ marginBottom: '1.25rem' }}>
          The page you are looking for does not exist.
        </p>
        <Link to="/events" className="btn btn-primary">
          Go to Events
        </Link>
      </div>
    </main>
  );
}
