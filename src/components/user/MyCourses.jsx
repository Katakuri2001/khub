import React, { useEffect, useState } from 'react'
import { ClientNav } from '../nav/ClientNav'
import { Footer } from '../footers/Footer'
import CourseView from './CourseView'
import { listCourses } from '../../api/coursesApi'
import { listSubscriptions } from '../../api/subscriptionsApi'
import { getUser } from '../../utils/auth'

export default function MyCourses(){
  const [courses, setCourses] = useState([])
  const [subs, setSubs] = useState([])
  const user = getUser()

  useEffect(()=>{
    let mounted = true
    async function load(){
      try{
        const [allCourses, allSubs] = await Promise.all([listCourses().catch(()=>[]), listSubscriptions().catch(()=>[])]);
        if(!mounted) return
        setCourses(allCourses || [])
        // filter subscriptions for this user
        const mySubs = (allSubs || []).filter(s=> !user || s.userEmail === user.email)
        setSubs(mySubs)
      }catch(err){
        console.error('MyCourses load failed', err)
      }
    }
    load()
    return ()=>{ mounted = false }
  }, [user])

  const paired = subs.map(s=> ({ subscription: s, course: courses.find(c=> String(c.id) === String(s.courseId)) }))

  return (
    <div className="min-h-screen bg-animated">
      <ClientNav />
      <div className="max-w-6xl mx-auto p-6">
        <h1 className="text-2xl font-semibold mb-4">My Courses</h1>

        {paired.length === 0 && <div className="p-4 bg-white/5 rounded border border-white/10">You have no subscribed courses.</div>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {paired.map(({ course, subscription }) => (
            <div key={subscription.id}>
              {course ? (
                <CourseView course={course} subscription={subscription} />
              ) : (
                <div className="p-4 bg-white/5 rounded border border-white/10">Course {subscription.courseId} (not found)</div>
              )}
            </div>
          ))}
        </div>
      </div>
      <Footer />
    </div>
  )
}
