import { useState, useCallback } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './hooks/useAuth'
import Intro from './components/Intro'
import Home from './pages/Home'
import Membership from './pages/Membership'
import Blog from './pages/Blog'
import BlogArticle from './pages/BlogArticle'
import Course from './pages/Course'
import CourseDetail from './pages/CourseDetail'
import AutoCAD from './pages/AutoCAD'
import Checkout from './pages/Checkout'
import Login from './pages/Login'
import PasswordRecovery from './pages/PasswordRecovery'
import NotFound from './pages/NotFound'
import Signup from './pages/Signup'
import TeacherApplication from './pages/TeacherApplication'
import AdminSetup from './pages/adminsetup/AdminSetup'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminSupport from './pages/admin/AdminSupport'
import Teacher from './pages/Teacher'
import Support from './pages/Support'
import Help from './pages/Help'
import Bundle from './pages/Bundle'
import CourseAccess from './pages/CourseAccess'
import MyCourses from './pages/MyCourses'
import UserDashboard from './pages/UserDashboard'
import { getStoredUser } from './utils/auth'

function RequireRoles({ allowedRoles = null, children }) {
  const user = getStoredUser()
  if (!user) return <Navigate to="/login" replace />
  if (allowedRoles && allowedRoles.length > 0) {
    const role = String(user.role || (user.roles && user.roles[0]) || '').toLowerCase()
    const list = allowedRoles.map((r) => String(r).toLowerCase())
    if (!list.includes(role)) return <Navigate to="/" replace />
  }
  return children
}

function App() {
  const [introDone, setIntroDone] = useState(() => {
    try { return sessionStorage.getItem('khub_intro_done') === '1'; } catch { return false; }
  });

  const handleIntroComplete = useCallback(() => {
    try { sessionStorage.setItem('khub_intro_done', '1'); } catch { /* ignore */ }
    setIntroDone(true);
  }, []);

  return (
    <AuthProvider>
      {!introDone && <Intro onComplete={handleIntroComplete} />}
      <BrowserRouter>
        <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/Membership" element={<Membership />} />
        <Route path="/Blog" element={<Blog />} />
        <Route path="/blog/:id" element={<BlogArticle />} />
        <Route path="/Course" element={<Course />} />
        <Route path="/course/:id" element={<CourseDetail />} />
        <Route path="/Course/AutoCAD" element={<AutoCAD />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/LoginForm" element={<Login />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<PasswordRecovery />} />
        <Route path="/reset-password" element={<PasswordRecovery confirm />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/TeacherApplicationForm" element={<TeacherApplication />} />
        <Route path="/admin-setup" element={<AdminSetup />} />
        <Route
          path="/admin"
          element={
            <RequireRoles allowedRoles={['admin', 'subadmin']}>
              <AdminDashboard />
            </RequireRoles>
          }
        />
        <Route
          path="/admin/support"
          element={
            <RequireRoles allowedRoles={['admin', 'subadmin']}>
              <AdminSupport />
            </RequireRoles>
          }
        />
        <Route
          path="/teacher"
          element={
            <RequireRoles allowedRoles={['teacher']}>
              <Teacher />
            </RequireRoles>
          }
        />
        <Route path="/support" element={<Support />} />
        <Route path="/help" element={<Help />} />
        <Route path="/bundle/:id" element={<Bundle />} />
        <Route path="/course-access" element={<CourseAccess />} />
        <Route path="/course-access/:id" element={<CourseAccess />} />
        <Route
          path="/my-courses"
          element={
            <RequireRoles>
              <MyCourses />
            </RequireRoles>
          }
        />
        <Route
          path="/user-dashboard"
          element={
            <RequireRoles allowedRoles={['user']}>
              <UserDashboard />
            </RequireRoles>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App