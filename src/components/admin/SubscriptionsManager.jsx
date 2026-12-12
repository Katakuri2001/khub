import React, { useEffect, useState } from 'react';
import { listSubscriptions, makePayment } from '../../api/subscriptionsApi';
import { getCourse } from '../../api/coursesApi';
import { useNavigate } from 'react-router-dom';

export default function SubscriptionsManager() {
  const [subs, setSubs] = useState([]);
  const navigate = useNavigate();

  function load() { listSubscriptions().then(setSubs).catch(()=>setSubs([])); }

  useEffect(()=>{ load(); }, []);

  const handleConfirm = async (s) => {
    try {
      await makePayment(s.id);
      // fetch course data to pass to access page
      const c = await getCourse(s.courseId);
      // navigate to course access page as admin to preview/grant access
      navigate('/course-access', { state: { course: c, confirmed: true } });
    } catch (err) {
      console.error('Failed to confirm payment', err);
      alert('Failed to confirm payment');
    } finally {
      load();
    }
  };

  return (
    <div className="mt-4 bg-white/5 p-4 rounded border border-white/10">
      <div className="flex justify-between items-center">
        <div className="text-white font-semibold">Subscriptions (Admin)</div>
        <button onClick={()=>load()} className="px-2 py-1 bg-blue-600 rounded">Refresh</button>
      </div>

      <div className="mt-3 space-y-2">
        {subs.length===0 && <div className="text-white/70">No subscriptions</div>}
        {subs.map(s => (
           <div key={s.id} className="p-2 bg-white/3 rounded flex justify-between items-start gap-2">
             <div className="min-w-0">
               <div className="text-white font-medium break-words">{s.userEmail} — Course {s.courseId}</div>
              <div className="text-sm text-white/70">Plan: {s.paymentPlan} • Status: {s.active? 'Active' : 'Pending'}</div>
            </div>
            <div className="flex flex-col items-end gap-2">
               {!s.active && <button onClick={()=>handleConfirm(s)} className="px-2 py-1 bg-green-600 rounded text-white text-sm shrink-0">Confirm Payment</button>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
