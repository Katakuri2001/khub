import React from 'react';
import { useNavigate } from 'react-router-dom';
import { logout } from '../api/authApi';

/**
 * SignOut button component
 * Props:
 *  - onSignOut() optional callback called after sign-out.
 */
export default function SignOut({ onSignOut }) {
  const navigate = useNavigate();
  const handleSignOut = async () => {
    await logout();
    if (typeof onSignOut === 'function') onSignOut();
    navigate('/login');
  };

  return (
    <button
      onClick={handleSignOut}
      className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded"
    >
      Sign Out
    </button>
  );
}
