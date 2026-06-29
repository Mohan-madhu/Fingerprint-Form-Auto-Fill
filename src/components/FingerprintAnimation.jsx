import { motion, useAnimationControls } from 'framer-motion'
import { useEffect } from 'react'

export default function FingerprintAnimation({ state = 'idle', size = 180 }) {
  // state: 'idle' | 'scanning' | 'success' | 'error'
  const controls = useAnimationControls()

  const colors = {
    idle: '#6366f1',
    scanning: '#818cf8',
    success: '#22c55e',
    error: '#ef4444',
  }

  const color = colors[state] || colors.idle

  useEffect(() => {
    if (state === 'scanning') {
      controls.start({
        opacity: [0.4, 1, 0.4],
        transition: { duration: 1.5, repeat: Infinity, ease: 'easeInOut' },
      })
    } else if (state === 'success') {
      controls.start({ opacity: 1, scale: [1, 1.08, 1], transition: { duration: 0.5 } })
    } else if (state === 'error') {
      controls.start({
        x: [-6, 6, -6, 6, 0],
        transition: { duration: 0.4 },
      })
    } else {
      controls.start({ opacity: 0.6, x: 0, scale: 1, transition: { duration: 0.3 } })
    }
  }, [state])

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      {/* Glow rings */}
      {state === 'scanning' && (
        <>
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="absolute rounded-full border border-brand-500/30"
              style={{ width: size + i * 30, height: size + i * 30 }}
              animate={{ opacity: [0.6, 0, 0.6], scale: [0.9, 1.1, 0.9] }}
              transition={{ duration: 2, delay: i * 0.4, repeat: Infinity }}
            />
          ))}
        </>
      )}

      {/* Main fingerprint SVG */}
      <motion.div animate={controls} className="relative z-10">
        <svg
          width={size}
          height={size}
          viewBox="0 0 200 200"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Outer glow */}
          <defs>
            <filter id="glow">
              <feGaussianBlur stdDeviation="3" result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <clipPath id="scan-clip">
              <ScanLine state={state} size={size} />
            </clipPath>
          </defs>

          {/* Fingerprint ridges */}
          {RIDGES.map((d, i) => (
            <motion.path
              key={i}
              d={d}
              stroke={color}
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
              filter="url(#glow)"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{
                pathLength: 1,
                opacity: state === 'idle' ? 0.55 : 0.9,
              }}
              transition={{ duration: 0.8, delay: i * 0.06, ease: 'easeOut' }}
            />
          ))}

          {/* Scan line overlay */}
          {state === 'scanning' && (
            <motion.line
              x1="20"
              x2="180"
              y1="100"
              y2="100"
              stroke={color}
              strokeWidth="2"
              strokeLinecap="round"
              animate={{ y1: [40, 160, 40], y2: [40, 160, 40], opacity: [0, 1, 0] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}

          {/* Success checkmark */}
          {state === 'success' && (
            <motion.path
              d="M70 105 L90 125 L130 85"
              stroke="#22c55e"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
          )}

          {/* Error X */}
          {state === 'error' && (
            <>
              <motion.path
                d="M80 80 L120 120"
                stroke="#ef4444"
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.3 }}
              />
              <motion.path
                d="M120 80 L80 120"
                stroke="#ef4444"
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.3, delay: 0.1 }}
              />
            </>
          )}
        </svg>
      </motion.div>
    </div>
  )
}

function ScanLine() { return null }

// Fingerprint ridge paths (hand-crafted SVG paths for a fingerprint look)
const RIDGES = [
  // Center whorl
  'M100 100 C100 90, 110 85, 115 90 C120 95, 118 108, 110 112 C102 116, 90 112, 86 105 C82 98, 85 87, 92 84 C99 81, 112 82, 118 90',
  // Middle ring
  'M100 100 C100 78, 122 72, 130 82 C138 92, 135 115, 122 122 C109 129, 88 125, 80 113 C72 101, 75 80, 88 73 C101 66, 122 68, 132 80',
  // Outer rings
  'M68 100 C68 72, 98 58, 120 64 C142 70, 152 94, 148 116 C144 138, 124 148, 100 147 C76 146, 57 132, 55 112',
  'M58 95 C58 62, 92 46, 118 50 C144 54, 160 80, 157 108 C154 136, 134 153, 108 155 C82 157, 60 142, 53 118',
  // Upper arch
  'M78 70 C90 58, 112 56, 126 64',
  // Lower arch
  'M75 135 C90 148, 114 150, 128 140',
  // Left side
  'M62 100 C60 82, 68 65, 80 58',
  // Right side
  'M140 100 C142 82, 136 65, 124 58',
]
