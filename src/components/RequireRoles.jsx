import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getProtectedRouteState } from '../utils/auth';

export default function RequireRoles({ allowedRoles = null, children }) {
  const { user, loading } = useAuth();
  const state = getProtectedRouteState(user, loading, allowedRoles);

  if (state === 'loading') {
    return <div role="status" aria-live="polite">Checking your session...</div>;
  }
  if (state === 'unauthenticated') return <Navigate to="/login" replace />;
  if (state === 'forbidden') return <Navigate to="/" replace />;
  return children;
}
