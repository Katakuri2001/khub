import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import SignIn from './components/SignIn';
import SignOut from './components/SignOut';
import ProtectedRoute from './components/ProtectedRoute';
import AdminPanel from './components/AdminPanel';
import { getSession } from './utils/auth';

function HomePage() {
  const session = getSession();
  return (
    <div className="p-8 text-white">
      <h1 className="text-2xl font-semibold">KHub authentication demo</h1>
      <p className="mt-2">You are signed in as {session?.user?.email || 'a guest'}.</p>
      <div className="mt-4">
        <SignOut />
      </div>
    </div>
  );
}

function LoginPage() {
  return <SignIn />;
}

function AdminPage() {
  const session = getSession();
  return <AdminPanel user={session?.user} />;
}

function App() {
  return (
    <div className="w-screen h-auto 2xl:flex 2xl:justify-center">
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute roles={['admin', 'sub-admin', 'teacher', 'user']} />}>
            <Route path="/" element={<HomePage />} />
          </Route>
          <Route element={<ProtectedRoute roles={['admin']} />}> 
            <Route path="/admin" element={<AdminPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
