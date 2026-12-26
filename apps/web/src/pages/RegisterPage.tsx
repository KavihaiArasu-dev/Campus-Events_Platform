import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../services/api';
import { PASSWORD_RULES, isPasswordValid } from '../utils/password';
import { PasswordInput } from '../components/PasswordInput';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isPasswordValid(password)) {
      setError('Please meet all password requirements below.');
      return;
    }
    setSubmitting(true);
    try {
      await register(name, email, password);
      navigate('/events');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Registration failed.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="sidebar-brand" style={{ padding: '0 0 1.25rem' }}>
          <div className="brand-mark">
            <GraduationCap size={20} />
          </div>
          <div>
            <div className="brand-title">CampusConnect</div>
            <div className="brand-subtitle">Create your student account</div>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="stack">
          <label>
            Full name
            <input type="text" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </label>
          <label>
            Password
            <PasswordInput
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </label>
          <ul style={{ margin: '-0.35rem 0 0', paddingLeft: '1.1rem', fontSize: '0.78rem', listStyle: 'none' }}>
            {PASSWORD_RULES.map((rule) => {
              const ok = rule.test(password);
              return (
                <li key={rule.label} style={{ color: ok ? 'var(--green)' : 'var(--text-muted)' }}>
                  {ok ? '✓' : '○'} {rule.label}
                </li>
              );
            })}
          </ul>
          {error && <p role="alert" className="error">{error}</p>}
          <button type="submit" className="btn btn-primary" disabled={submitting || !isPasswordValid(password)}>
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>
        <p className="muted" style={{ marginTop: '1rem', textAlign: 'center' }}>
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </div>
    </main>
  );
}
