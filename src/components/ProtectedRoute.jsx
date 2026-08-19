import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { getSession } from '../utils/auth';

export default function ProtectedRoute({ roles = [], redirectTo = '/login' }) {
  const session = getSession();
  if (!session?.user) {
    return <Navigate to={redirectTo} replace />;
  }
  if (roles.length && !roles.includes(session.user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }
  return <Outlet />;
}
