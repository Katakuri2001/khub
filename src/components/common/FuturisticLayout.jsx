import React from 'react'

export default function FuturisticLayout({ children, className = '' }) {
  return (
    <div className={`min-h-screen w-full bg-gradient-to-br from-gray-900 via-gray-700/80 to-white/5 ${className}`}>
      <div className="min-h-screen backdrop-blur-sm bg-white/5">
        {children}
      </div>
    </div>
  )
}
