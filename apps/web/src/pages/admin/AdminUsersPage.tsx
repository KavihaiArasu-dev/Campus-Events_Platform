import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Plus, Search, Shield } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../types/api';
import { PASSWORD_RULES, isPasswordValid } from '../../utils/password';
import { PasswordInput } from '../../components/PasswordInput';

interface AdminUserRow {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

interface UsersResponse {
  items: AdminUserRow[];
  total: number;
  page: number;
  totalPages: number;
}

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [selected, setSelected] = useState<AdminUserRow | null>(null);
  const [nextRole, setNextRole] = useState<UserRole>('organizer');
  const [confirming, setConfirming] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newConfirmPassword, setNewConfirmPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('attendee');
  const [createError, setCreateError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: async () =>
      api.post('/admin/users', {
        name: newName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        role: newRole,
      }),
    onSuccess: () => {
      setFeedback({ type: 'success', text: `User ${newEmail.trim()} created as ${newRole}.` });
      setCreateOpen(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewConfirmPassword('');
      setNewRole('attendee');
      setCreateError(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => {
      setCreateError(getApiErrorMessage(err, 'Failed to create user.'));
    },
  });

  function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    setCreateError(null);
    if (!isPasswordValid(newPassword)) {
      setCreateError('Please meet all password requirements.');
      return;
    }
    if (newPassword !== newConfirmPassword) {
      setCreateError('Passwords do not match.');
      return;
    }
    createMutation.mutate();
  }

  const query = useQuery({
    queryKey: ['admin', 'users', { search, roleFilter }],
    queryFn: async () => {
      const params: Record<string, string | number> = { limit: 50 };
      if (search.trim()) params.search = search.trim();
      if (roleFilter) params.role = roleFilter;
      return (await api.get<UsersResponse>('/admin/users', { params })).data;
    },
  });

  const roleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: UserRole }) =>
      api.patch(`/admin/users/${userId}/role`, { role }),
    onSuccess: () => {
      setFeedback({ type: 'success', text: `Role updated to ${nextRole}.` });
      setSelected(null);
      setConfirming(false);
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Failed to update role.') });
      setConfirming(false);
    },
  });

  function openRoleModal(row: AdminUserRow) {
    setSelected(row);
    setNextRole(row.role === 'attendee' ? 'organizer' : row.role);
    setConfirming(false);
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="page-subtitle">Manage registered users and assign Organizer or Admin roles.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
          <Plus size={15} /> Create User
        </button>
      </header>

      {feedback && (
        <p role="alert" className={feedback.type === 'success' ? 'success' : 'error'} style={{ marginBottom: '1rem' }}>
          {feedback.text}
        </p>
      )}

      <div className="section-header">
        <div className="search-input">
          <Search size={15} className="search-icon" />
          <input
            type="search"
            aria-label="Search users"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
        >
          <option value="">All roles</option>
          <option value="attendee">Attendee</option>
          <option value="organizer">Organizer</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      <div className="card" style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
              <th style={{ padding: '0.65rem' }}>Name</th>
              <th style={{ padding: '0.65rem' }}>Email</th>
              <th style={{ padding: '0.65rem' }}>Role</th>
              <th style={{ padding: '0.65rem' }}>Registered</th>
              <th style={{ padding: '0.65rem' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {(query.data?.items ?? []).map((u) => {
              const isSelf = currentUser?.id === u._id;
              return (
                <tr key={u._id} style={{ borderBottom: '1px solid #f0f2f6' }}>
                  <td style={{ padding: '0.65rem', fontWeight: 600 }}>{u.name}</td>
                  <td style={{ padding: '0.65rem' }}>{u.email}</td>
                  <td style={{ padding: '0.65rem' }}><span className="role-pill">{u.role}</span></td>
                  <td style={{ padding: '0.65rem' }} className="muted">{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td style={{ padding: '0.65rem' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem' }}
                      disabled={isSelf}
                      title={isSelf ? 'You cannot change your own role' : 'Change role'}
                      onClick={() => openRoleModal(u)}
                    >
                      <Shield size={14} /> Change Role
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {query.isLoading && <p className="muted" style={{ padding: '1rem' }}>Loading users...</p>}
        {!query.isLoading && (query.data?.items.length ?? 0) === 0 && (
          <p className="muted" style={{ padding: '1rem' }}>No users found.</p>
        )}
      </div>

      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(20, 23, 43, 0.45)',
            display: 'grid',
            placeItems: 'center',
            padding: '1rem',
            zIndex: 50,
          }}
        >
          <div className="auth-card">
            <h2 style={{ marginTop: 0 }}>Create User</h2>
            <form onSubmit={handleCreateSubmit} className="stack">
              <label>
                Full Name
                <input type="text" required minLength={2} value={newName} onChange={(e) => setNewName(e.target.value)} />
              </label>
              <label>
                Email Address
                <input type="email" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
              </label>
              <label>
                Password
                <PasswordInput required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </label>
              <ul style={{ margin: '-0.35rem 0 0', paddingLeft: '0.2rem', fontSize: '0.78rem', listStyle: 'none' }}>
                {PASSWORD_RULES.map((rule) => {
                  const ok = rule.test(newPassword);
                  return (
                    <li key={rule.label} style={{ color: ok ? 'var(--green)' : 'var(--text-muted)' }}>
                      {ok ? '✓' : '○'} {rule.label}
                    </li>
                  );
                })}
              </ul>
              <label>
                Confirm Password
                <PasswordInput required minLength={8} value={newConfirmPassword} onChange={(e) => setNewConfirmPassword(e.target.value)} />
              </label>
              <label>
                Role
                <select value={newRole} onChange={(e) => setNewRole(e.target.value as UserRole)}>
                  <option value="attendee">Attendee</option>
                  <option value="organizer">Organizer</option>
                  <option value="admin">Admin</option>
                </select>
              </label>
              {createError && <p role="alert" className="error">{createError}</p>}
              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(20, 23, 43, 0.45)',
            display: 'grid',
            placeItems: 'center',
            padding: '1rem',
            zIndex: 50,
          }}
        >
          <div className="auth-card">
            <h2 style={{ marginTop: 0 }}>Assign Role</h2>
            <p className="muted">
              User: <strong>{selected.name}</strong> ({selected.email})<br />
              Current role: <span className="role-pill">{selected.role}</span>
            </p>
            {!confirming ? (
              <div className="stack">
                <label>
                  New role
                  <select value={nextRole} onChange={(e) => setNextRole(e.target.value as UserRole)}>
                    <option value="attendee">Attendee</option>
                    <option value="organizer">Organizer</option>
                    <option value="admin">Admin</option>
                  </select>
                </label>
                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setSelected(null)}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setConfirming(true)}
                  >
                    Continue
                  </button>
                </div>
              </div>
            ) : (
              <div className="stack">
                <p>
                  Confirm changing <strong>{selected.name}</strong>&apos;s role from{' '}
                  <strong>{selected.role}</strong> to <strong>{nextRole}</strong>?
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)}>
                    Back
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={roleMutation.isPending}
                    onClick={() => roleMutation.mutate({ userId: selected._id, role: nextRole })}
                  >
                    {roleMutation.isPending ? 'Saving...' : 'Confirm Change'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
