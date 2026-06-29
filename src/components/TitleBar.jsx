import { useNavigate, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'

const ipc = window.electron

export default function TitleBar() {
  const navigate = useNavigate()
  const location = useLocation()

  const navItems = [
    { path: '/', label: 'Home' },
    { path: '/register', label: 'Register' },
    { path: '/verify', label: 'Verify' },
    { path: '/users', label: 'Users' },
  ]

  return (
    <div className="drag-region h-12 flex items-center justify-between px-4 border-b border-white/5 bg-navy-800/80 backdrop-blur-sm shrink-0">
      {/* Logo */}
      <div className="no-drag flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-brand-600 flex items-center justify-center">
          <FingerprintIcon className="w-4 h-4 text-white" />
        </div>
        <span className="text-sm font-bold text-white tracking-tight">Fingerprint Challan</span>
      </div>

      {/* Nav */}
      <nav className="no-drag flex items-center gap-1">
        {navItems.map((item) => (
          <button
            key={item.path}
            onClick={() => navigate(item.path)}
            className="relative px-4 py-1.5 text-xs font-medium rounded-lg transition-colors duration-200"
          >
            <span className={location.pathname === item.path ? 'text-white' : 'text-white/40 hover:text-white/70'}>
              {item.label}
            </span>
            {location.pathname === item.path && (
              <motion.div
                layoutId="nav-pill"
                className="absolute inset-0 bg-white/10 rounded-lg"
                transition={{ type: 'spring', duration: 0.3 }}
              />
            )}
          </button>
        ))}
      </nav>

      {/* Window controls */}
      <div className="no-drag flex items-center gap-1.5">
        <button
          onClick={() => ipc?.windowMinimize()}
          className="w-3 h-3 rounded-full bg-yellow-400 hover:bg-yellow-300 transition-colors"
        />
        <button
          onClick={() => ipc?.windowMaximize()}
          className="w-3 h-3 rounded-full bg-green-400 hover:bg-green-300 transition-colors"
        />
        <button
          onClick={() => ipc?.windowClose()}
          className="w-3 h-3 rounded-full bg-red-500 hover:bg-red-400 transition-colors"
        />
      </div>
    </div>
  )
}

function FingerprintIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" strokeOpacity="0" />
      <path d="M17.5 12c0 3.04-2.46 5.5-5.5 5.5" strokeLinecap="round" />
      <path d="M6.5 12c0-3.04 2.46-5.5 5.5-5.5s5.5 2.46 5.5 5.5" strokeLinecap="round" />
      <path d="M12 8c2.21 0 4 1.79 4 4" strokeLinecap="round" />
      <path d="M8 12c0-2.21 1.79-4 4-4" strokeLinecap="round" />
      <path d="M12 14.5c-1.38 0-2.5-1.12-2.5-2.5S10.62 9.5 12 9.5s2.5 1.12 2.5 2.5" strokeLinecap="round" />
    </svg>
  )
}
