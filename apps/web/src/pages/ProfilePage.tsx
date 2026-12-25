import { useAuth } from '../context/AuthContext';

export function ProfilePage() {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Profile</h1>
          <p className="page-subtitle">Your CampusConnect account details.</p>
        </div>
      </header>
      <div className="card" style={{ maxWidth: 480 }}>
        <div className="stack">
          <div>
            <div className="muted">Full name</div>
            <strong>{user.name}</strong>
          </div>
          <div>
            <div className="muted">Email</div>
            <strong>{user.email}</strong>
          </div>
          <div>
            <div className="muted">Role</div>
            <span className="role-pill">{user.role}</span>
          </div>
          <div style={{ paddingTop: '0.5rem' }}>
            <button type="button" className="btn btn-danger-outline" onClick={() => void logout()}>
              Logout
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
