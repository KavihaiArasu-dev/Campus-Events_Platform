import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <p style={{ padding: '1rem' }}>Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
