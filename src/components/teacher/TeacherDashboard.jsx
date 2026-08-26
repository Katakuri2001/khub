import React, { useEffect, useState } from 'react';
import { listSubscriptions, makePayment } from '../../api/subscriptionsApi';
import { listNotifications } from '../../api/notificationsApi';
import { getUser, setUser, clearUser } from '../../utils/auth';
import { useNavigate } from 'react-router-dom';

export default function TeacherDashboard({ user }) {
  const navigate = useNavigate();
  const [subs, setSubs] = useState([]);
  const [notes, setNotes] = useState([]);
  const [me, setMe] = useState(user || getUser());
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(()=>{ listSubscriptions().then(setSubs); listNotifications().then(setNotes); }, []);

  const handleRespond = (id) => {
    // simple acknowledgement flow: mark notification handled via local API
    // in practice teacher would respond via notificationsApi
    alert('Respond to user (demo): ' + id);
  };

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
            <div className="absolute right-0 mt-2 w-56 bg-white rounded shadow p-3 text-black">
              <div className="mb-2">Edit Account</div>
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

      <div className="bg-white/5 p-4 rounded border border-white/10">
        <div className="text-white font-semibold">Teacher Dashboard</div>
        <div className="text-sm text-white/70 mt-2">Hello {user?.username}</div>
      </div>

      <div className="bg-white/5 p-4 rounded border border-white/10">
        <div className="text-white font-semibold">Incoming Appointments</div>
        {notes.length===0 && <div className="text-white/70 mt-2">No appointments</div>}
        {notes.map(n=> (
          <div key={n.id} className="mt-2 p-2 bg-white/3 rounded flex justify-between items-center">
            <div>
              <div className="text-white">{n.message}</div>
              <div className="text-sm text-white/70">From: {n.from}</div>
            </div>
            <div>
              <button onClick={()=>handleRespond(n.id)} className="px-2 py-1 bg-green-600 rounded text-white">Respond</button>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white/5 p-4 rounded border border-white/10">
        <div className="text-white font-semibold">Subscriptions (demo)</div>
        {subs.map(s=> (
          <div key={s.id} className="mt-2 p-2 bg-white/3 rounded">
            <div className="text-white">{s.userEmail} — {s.paymentPlan}</div>
            <div className="text-sm text-white/70">Status: {s.active? 'Full access' : 'Partial access'}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
