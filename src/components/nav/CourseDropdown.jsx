import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getUser } from '../../utils/auth'
import { listSubscriptions } from '../../api/subscriptionsApi'
import { listCourses } from '../../api/coursesApi'

export default function CourseDropdown({ onClose }){
  const navigate = useNavigate()
  const [user, setUser] = useState(getUser())
  const [subs, setSubs] = useState([])
  const [courses, setCourses] = useState([])

  useEffect(()=>{
    let mounted = true
    async function load(){
      try{
        const [allCourses, allSubs] = await Promise.all([listCourses().catch(()=>[]), listSubscriptions().catch(()=>[])]);
        if(!mounted) return
        setCourses(allCourses || [])
        // filter subscriptions for this user (server may return all subs)
        const mySubs = (allSubs || []).filter(s=> !user || s.userEmail === user.email)
        setSubs(mySubs)
      }catch(err){
        console.warn('CourseDropdown: failed to load', err)
      }
    }
    load()
    return ()=>{ mounted = false }
  }, [user])

  const subscribedCourses = courses.filter(c=> subs.some(s=> String(s.courseId) === String(c.id)))
  const recommended = courses.filter(c=> !subscribedCourses.some(sc=> sc.id===c.id)).slice(0,3)

  if(!user) return null

  return (
    <div className="absolute left-0 top-full mt-2 w-[720px] z-50">
      <div className="backdrop-blur-sm bg-white/8 border border-white/10 rounded-lg p-4 shadow-xl">
        <div className="flex justify-between items-start">
          <div>
            <div className="flex gap-3 items-center mb-2">
              <Link to="/Course" className="text-white font-semibold">Course</Link>
              <button onClick={()=>{ navigate('/course-access'); onClose?.(); }} className="text-white/80 text-sm">My Courses</button>
            </div>
            <div className="text-sm text-white/70 mb-3">Subscribed courses</div>
            <div className="grid grid-cols-3 gap-3">
              {subscribedCourses.length===0 && <div className="text-white/60 col-span-3">No subscriptions yet.</div>}
              {subscribedCourses.map(c=> (
                <div key={c.id} className="p-2 bg-white/5 rounded flex gap-2 items-center cursor-pointer" onClick={()=>{ navigate('/course-access', { state: { course: c, confirmed: true } }); onClose?.(); }}>
                  {c.cover ? <img src={c.cover} alt="cover" className="w-16 h-12 object-cover rounded" /> : <div className="w-16 h-12 bg-white/10 rounded" />}
                  <div className="text-sm text-white/80">{c.title}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="w-1/3 pl-4">
            <div className="text-sm text-white/70 mb-3">Recommended</div>
            <div className="space-y-2">
              {recommended.map(c=> (
                <div key={c.id} className="flex items-center gap-3 p-2 bg-white/5 rounded cursor-pointer" onClick={()=>{ navigate('/Course/AutoCAD'); onClose?.(); }}>
                  {c.cover ? <img src={c.cover} alt="cover" className="w-12 h-10 object-cover rounded" /> : <div className="w-12 h-10 bg-white/10 rounded" />}
                  <div className="text-sm text-white/80">{c.title}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
