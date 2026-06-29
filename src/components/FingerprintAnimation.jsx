import { useId } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

const THEMES = {
  idle: { color: '#7c83ff', label: 'Fingerprint scanner ready' },
  scanning: { color: '#38bdf8', label: 'Scanning fingerprint' },
  success: { color: '#34d399', label: 'Fingerprint verified' },
  error: { color: '#fb7185', label: 'Fingerprint not recognized' },
}

export default function FingerprintAnimation({ state = 'idle', size = 180 }) {
  const theme = THEMES[state] || THEMES.idle
  const uid = useId().replace(/:/g, '')
  const glowId = `sensor-glow-${uid}`
  const beamId = `scan-beam-${uid}`
  const panelId = `sensor-panel-${uid}`

  return (
    <motion.div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      animate={state === 'error' ? { x: [0, -4, 4, -3, 3, 0] } : { x: 0 }}
      transition={{ duration: 0.38 }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 240 240"
        fill="none"
        role="img"
        aria-label={theme.label}
      >
        <defs>
          <radialGradient id={panelId} cx="50%" cy="42%" r="64%">
            <stop offset="0" stopColor={theme.color} stopOpacity="0.12" />
            <stop offset="0.62" stopColor="#101a33" stopOpacity="0.94" />
            <stop offset="1" stopColor="#090f20" />
          </radialGradient>
          <linearGradient id={beamId} x1="0" y1="0" x2="1" y2="0">
            <stop stopColor={theme.color} stopOpacity="0" />
            <stop offset="0.18" stopColor={theme.color} stopOpacity="0.85" />
            <stop offset="0.5" stopColor="#ffffff" />
            <stop offset="0.82" stopColor={theme.color} stopOpacity="0.85" />
            <stop offset="1" stopColor={theme.color} stopOpacity="0" />
          </linearGradient>
          <filter id={glowId} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Instrument housing */}
        <circle cx="120" cy="120" r="108" fill={`url(#${panelId})`} />
        <circle cx="120" cy="120" r="107" stroke="#ffffff" strokeOpacity="0.06" strokeWidth="2" />
        <motion.circle
          cx="120"
          cy="120"
          r="96"
          stroke={theme.color}
          strokeOpacity={state === 'idle' ? 0.2 : 0.38}
          strokeWidth="1.5"
          strokeDasharray={state === 'scanning' ? '8 10' : '2 10'}
          animate={state === 'scanning' ? { rotate: 360 } : { rotate: 0 }}
          transition={{ duration: 8, repeat: state === 'scanning' ? Infinity : 0, ease: 'linear' }}
          style={{ transformOrigin: '120px 120px' }}
        />

        <ScannerCorners color={theme.color} active={state === 'scanning'} />

        {/* Precise biometric ridge map */}
        <motion.g
          animate={{
            opacity: state === 'success' || state === 'error' ? 0.32 : 1,
            scale: state === 'scanning' ? [1, 1.015, 1] : 1,
          }}
          transition={{ duration: 1.6, repeat: state === 'scanning' ? Infinity : 0 }}
          style={{ transformOrigin: '120px 120px' }}
        >
          {RIDGES.map((path, index) => (
            <motion.path
              key={path}
              d={path}
              stroke={theme.color}
              strokeWidth="3.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.88 }}
              transition={{ duration: 0.65, delay: index * 0.035, ease: 'easeOut' }}
            />
          ))}
        </motion.g>

        {/* Scanner beam */}
        <AnimatePresence>
          {state === 'scanning' && (
            <motion.g
              initial={{ y: 72, opacity: 0 }}
              animate={{ y: [72, 168, 72], opacity: [0, 1, 1, 0] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
            >
              <rect x="53" y="-13" width="134" height="26" rx="13" fill={theme.color} opacity="0.07" />
              <rect x="48" y="-1.25" width="144" height="2.5" rx="1.25" fill={`url(#${beamId})`} filter={`url(#${glowId})`} />
            </motion.g>
          )}
        </AnimatePresence>

        {/* Result badge is separate from the ridge map for instant readability */}
        <AnimatePresence mode="wait">
          {state === 'success' && <ResultBadge key="success" type="success" />}
          {state === 'error' && <ResultBadge key="error" type="error" />}
        </AnimatePresence>
      </svg>
    </motion.div>
  )
}

function ScannerCorners({ color, active }) {
  const paths = [
    'M66 91V75c0-5 4-9 9-9h16',
    'M149 66h16c5 0 9 4 9 9v16',
    'M174 149v16c0 5-4 9-9 9h-16',
    'M91 174H75c-5 0-9-4-9-9v-16',
  ]

  return paths.map((path, index) => (
    <motion.path
      key={path}
      d={path}
      stroke={color}
      strokeWidth="3"
      strokeLinecap="round"
      animate={{ opacity: active ? [0.4, 1, 0.4] : 0.42 }}
      transition={{ duration: 1.4, delay: index * 0.12, repeat: active ? Infinity : 0 }}
    />
  ))
}

function ResultBadge({ type }) {
  const success = type === 'success'
  const color = success ? '#34d399' : '#fb7185'

  return (
    <motion.g
      initial={{ opacity: 0, scale: 0.55 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.7 }}
      transition={{ type: 'spring', stiffness: 360, damping: 22 }}
      style={{ transformOrigin: '166px 166px' }}
    >
      <circle cx="166" cy="166" r="32" fill="#091321" stroke={color} strokeOpacity="0.28" strokeWidth="8" />
      <circle cx="166" cy="166" r="26" fill={color} />
      {success ? (
        <motion.path
          d="M153 166l9 9 17-19"
          stroke="#052e26"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.36, delay: 0.12 }}
        />
      ) : (
        <>
          <motion.path
            d="M157 157l18 18"
            stroke="#4c0519"
            strokeWidth="5.5"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.24, delay: 0.08 }}
          />
          <motion.path
            d="M175 157l-18 18"
            stroke="#4c0519"
            strokeWidth="5.5"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.24, delay: 0.14 }}
          />
        </>
      )}
    </motion.g>
  )
}

const RIDGES = [
  'M54 116c0-37 29-66 66-66s66 29 66 66',
  'M69 117c0-29 22-52 51-52s51 23 51 52',
  'M84 117c0-20 16-37 36-37s36 17 36 37',
  'M99 118c0-12 9-22 21-22s21 10 21 22',
  'M54 132c2 27 12 50 30 68',
  'M70 125c0 32 10 58 30 78',
  'M86 119c0 38 12 67 35 86',
  'M103 118c0 35 8 59 26 79',
  'M120 112c0 34-4 58-16 78',
  'M137 119c0 32-7 56-21 76',
  'M154 120c0 30-8 54-24 73',
  'M170 126c0 27-8 49-23 66',
  'M186 133c-3 24-11 43-24 58',
]
