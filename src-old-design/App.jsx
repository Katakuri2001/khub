import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import SignIn from './components/SignIn';
import ProtectedRoute from './components/ProtectedRoute';
import AdminPanel from './components/AdminPanel';
import { Home } from './components/Home';
import { CourseDetail } from './components/CourseDetail';
import MememberShip from './components/MememberShip';
import CheckOutPage from './components/CheckOutPage';
import { Course } from './components/routes/Course';
import { AutoCAD } from './components/routes/courseRoutes/AutoCAD';
import Blog from './components/routes/Blog';
import TeacherDashboard from './components/teacher/TeacherDashboard';
import UserDashboard from './components/user/UserDashboard';
import { getSession } from './utils/auth';

function DashboardPage() {
  const session = getSession();
  const user = session?.user;
  const role = user?.role;
  if (role === 'admin' || role === 'sub-admin') return <AdminPanel user={user} />;
  if (role === 'teacher') return <TeacherDashboard user={user} />;
  return <UserDashboard user={user} />;
}

function App() {
  return (
    <div className="w-screen h-auto 2xl:flex 2xl:justify-center">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/Course" element={<Course />} />
          <Route path="/Course/AutoCAD" element={<AutoCAD />} />
          <Route path="/CourseDetail" element={<CourseDetail />} />
          <Route path="/Blog" element={<Blog />} />
          <Route path="/Checkout" element={<CheckOutPage />} />
          <Route path="/membership" element={<MememberShip />} />
          <Route path="/login" element={<SignIn />} />
          <Route element={<ProtectedRoute roles={['admin', 'sub-admin', 'teacher', 'user']} />}>
            <Route path="/dashboard" element={<DashboardPage />} />
          </Route>
          <Route element={<ProtectedRoute roles={['admin', 'sub-admin']} />}>
            <Route path="/admin" element={<DashboardPage />} />
          </Route>
          <Route path="/LoginForm" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
