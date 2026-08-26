import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'

export default function TeacherApplicationForm(){
  const navigate = useNavigate()
  const [form, setForm] = useState({
    email:'', name:'', profession:'', years:'', job:'', university:'', phone:'', social:'', country:'', other:'', classes:[], cv:false
  })

  const handleChange = (e)=>{
    const { name, value, type, checked } = e.target
    if(type === 'checkbox' && name === 'classes'){
      const v = value
      setForm(s=> ({...s, classes: s.classes.includes(v) ? s.classes.filter(x=>x!==v) : [...s.classes, v]}))
      return
    }
    if(type === 'checkbox'){
      setForm(s=>({...s, [name]: checked}))
      return
    }
    setForm(s=>({...s, [name]: value}))
  }

  const handleSubmit = (e)=>{
    e.preventDefault()
    // TODO: send to backend. For now just log and redirect to home
    console.log('Teacher application submitted', form)
    navigate('/')
  }

  return (
    <div className="mt-6 p-4 bg-white/5 rounded border border-white/10">
      <h3 className="text-white font-semibold mb-3">Teacher Application Form</h3>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="text-white text-sm">Email</label>
            <input name="email" value={form.email} onChange={handleChange} className="w-full mt-1 p-2 rounded bg-white/10 text-white" placeholder="Enter your email address" />
          </div>
          <div className="w-28 flex items-end">
            <label className="inline-flex items-center text-white text-sm">
              <input type="checkbox" name="cv" checked={form.cv} onChange={handleChange} className="mr-2" />
              CV/Portfolio
            </label>
          </div>
        </div>

        <div>
          <label className="text-white text-sm">Name</label>
          <input name="name" value={form.name} onChange={handleChange} className="w-full mt-1 p-2 rounded bg-white/10 text-white" placeholder="Enter your full name" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-white text-sm">Field of profession</label>
            <input name="profession" value={form.profession} onChange={handleChange} className="w-full mt-1 p-2 rounded bg-white/10 text-white" placeholder="Enter your field of profession" />
          </div>
          <div>
            <label className="text-white text-sm">Year of experience</label>
            <input name="years" value={form.years} onChange={handleChange} className="w-full mt-1 p-2 rounded bg-white/10 text-white" placeholder="Enter your year of experience" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-white text-sm">Job</label>
            <input name="job" value={form.job} onChange={handleChange} className="w-full mt-1 p-2 rounded bg-white/10 text-white" placeholder="Enter your job if no type NO" />
          </div>
          <div>
            <label className="text-white text-sm">University, Major</label>
            <input name="university" value={form.university} onChange={handleChange} className="w-full mt-1 p-2 rounded bg-white/10 text-white" placeholder="Enter your university and major" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-white text-sm">Phone number</label>
            <input name="phone" value={form.phone} onChange={handleChange} className="w-full mt-1 p-2 rounded bg-white/10 text-white" placeholder="Enter your phone number" />
          </div>
          <div>
            <label className="text-white text-sm">Social Media</label>
            <input name="social" value={form.social} onChange={handleChange} className="w-full mt-1 p-2 rounded bg-white/10 text-white" placeholder="Enter your social media link" />
          </div>
        </div>

        <div>
          <label className="text-white text-sm">Country</label>
          <input name="country" value={form.country} onChange={handleChange} className="w-full mt-1 p-2 rounded bg-white/10 text-white" placeholder="Enter your country" />
        </div>

        <div>
          <label className="text-white text-sm">Any other platforms</label>
          <textarea name="other" value={form.other} onChange={handleChange} className="w-full mt-1 p-2 rounded bg-white/10 text-white" placeholder="Type here" rows={3} />
        </div>

        <div>
          <div className="text-white text-sm mb-2">Types of Classes</div>
          <label className="inline-flex items-center mr-4 text-white"><input type="checkbox" name="classes" value="zoom" onChange={handleChange} className="mr-2" />Zoom class</label>
          <label className="inline-flex items-center mr-4 text-white"><input type="checkbox" name="classes" value="video" onChange={handleChange} className="mr-2" />Video Class</label>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="px-4 py-2 bg-blue-600 rounded text-white">Submit application form</button>
        </div>
      </form>
    </div>
  )
}
