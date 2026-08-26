import React, { useEffect, useState } from 'react';
import CourseManager from './CourseManager';
import NotificationsPanel from './NotificationsPanel';
import TeacherManager from './TeacherManager';
import UploadManager from './UploadManager';

import SubscriptionsManager from './SubscriptionsManager';
import { listCourses } from '../../api/coursesApi';
import { getUser, setUser, clearUser } from '../../utils/auth';
import { useNavigate } from 'react-router-dom';

export default function AdminDashboard({ user }) {
  const navigate = useNavigate();
  const [stats, setStats] = useState({ totalCourses: 0, totalUsers: 0 });
  const [me, setMe] = useState(user || getUser());
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    listCourses().then((cs) => {
      setStats({ totalCourses: cs.length, totalUsers: Math.max(0, cs.reduce((s,c)=>s+(c.subscribers?c.subscribers.length:0),0)) });
    });
  }, []);

  const handleSave = () => {
    setUser(me);
    alert('Account updated (demo)');
    setMenuOpen(false);
  };

  const handleLogout = () => {
    clearUser();
    navigate('/');
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <div className="relative">
          <button onClick={()=>setMenuOpen(s=>!s)} className="px-3 py-2 bg-white/5 text-white rounded">Account</button>
          {menuOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded shadow p-3 text-black">
              <div className="mb-2 font-medium">Edit Account</div>
              <input className="w-full mb-2 p-2 border" value={me?.username||''} onChange={(e)=>setMe({...me, username: e.target.value})} placeholder="Username" />
              <input className="w-full mb-2 p-2 border" value={me?.photo||''} onChange={(e)=>setMe({...me, photo: e.target.value})} placeholder="Photo URL" />
              <input className="w-full mb-2 p-2 border" type="password" placeholder="New password" />
              <div className="flex justify-between">
                <button onClick={handleSave} className="px-2 py-1 bg-blue-600 text-white rounded">Save</button>
                <button onClick={handleLogout} className="px-2 py-1 bg-red-600 text-white rounded">Logout</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="card-futuristic">
        <div className="card-title">Admin Analytics</div>
        <div className="small muted mt-2">Total courses: {stats.totalCourses}</div>
        <div className="small muted">Total subscribers: {stats.totalUsers}</div>
      </div>

      <CourseManager />
      <SubscriptionsManager />

      <UploadManager />

      <TeacherManager />

      <NotificationsPanel />
    </div>
  );
}
