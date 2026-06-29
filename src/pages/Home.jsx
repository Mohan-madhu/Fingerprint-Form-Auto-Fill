import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'

const cards = [
  {
    path: '/register',
    title: 'Register User',
    description: 'Enroll a new user with their personal, banking details and fingerprint.',
    icon: UserPlusIcon,
    gradient: 'from-indigo-600 to-purple-600',
    glow: 'shadow-indigo-500/20',
  },
  {
    path: '/verify',
    title: 'Verify Identity',
    description: 'Place finger on the scanner to identify the user and retrieve their profile.',
    icon: ScanIcon,
    gradient: 'from-brand-600 to-cyan-500',
    glow: 'shadow-cyan-500/20',
  },
  {
    path: '/users',
    title: 'Manage Users',
    description: 'View all registered users and manage their enrollment records.',
    icon: UsersIcon,
    gradient: 'from-violet-600 to-pink-500',
    glow: 'shadow-violet-500/20',
  },
]

export default function Home() {
  const navigate = useNavigate()

  return (
    <div className="h-full flex flex-col items-center justify-center px-8 overflow-auto py-8">
      {/* Hero */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="text-center mb-12"
      >
        <div className="inline-flex items-center gap-2 bg-brand-600/10 border border-brand-500/30 rounded-full px-4 py-1.5 text-brand-400 text-xs font-medium mb-5">
          <span className="w-1.5 h-1.5 rounded-full bg-brand-400 animate-pulse" />
          USB Fingerprint Reader System
        </div>
        <h1 className="text-4xl font-bold text-white mb-3 tracking-tight">
          Fingerprint Challan System
        </h1>
        <p className="text-white/50 text-base max-w-md mx-auto">
          Securely register users with their biometric data and instantly verify identity for challan processing.
        </p>
      </motion.div>

      {/* Cards */}
      <div className="grid grid-cols-3 gap-5 w-full max-w-3xl">
        {cards.map((card, i) => (
          <motion.button
            key={card.path}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 + i * 0.1 }}
            whileHover={{ y: -4, scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate(card.path)}
            className={`glass rounded-2xl p-6 text-left group cursor-pointer shadow-xl ${card.glow} hover:border-white/20 transition-all duration-300`}
          >
            <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${card.gradient} flex items-center justify-center mb-5 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
              <card.icon className="w-6 h-6 text-white" />
            </div>
            <div className="text-white font-semibold text-base mb-2">{card.title}</div>
            <div className="text-white/40 text-xs leading-relaxed">{card.description}</div>
            <div className="mt-4 flex items-center gap-1 text-brand-400 text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              Open <ArrowRightIcon className="w-3 h-3" />
            </div>
          </motion.button>
        ))}
      </div>

      {/* Status bar */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="mt-10 flex items-center gap-6 text-xs text-white/30"
      >
        <span>Mantra MFS100 Compatible</span>
        <span className="w-1 h-1 rounded-full bg-white/20" />
        <span>Startek FM220U Compatible</span>
        <span className="w-1 h-1 rounded-full bg-white/20" />
        <span>SQLite Local Database</span>
      </motion.div>
    </div>
  )
}

function UserPlusIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <line x1="19" y1="8" x2="19" y2="14" />
      <line x1="22" y1="11" x2="16" y2="11" />
    </svg>
  )
}
function ScanIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" />
      <path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" />
      <line x1="7" y1="12" x2="17" y2="12" />
    </svg>
  )
}
function UsersIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  )
}
function ArrowRightIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
    </svg>
  )
}
