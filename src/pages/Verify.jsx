import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import FingerprintAnimation from '../components/FingerprintAnimation'
import UserCard from '../components/UserCard'

export default function Verify() {
  const [phase, setPhase] = useState('ready')   // ready | scanning | matching | found | notfound
  const [matchedUser, setMatchedUser] = useState(null)
  const [matchScore, setMatchScore] = useState(null)
  const [bestScore, setBestScore] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')
  const [debugInfo, setDebugInfo] = useState(null)
  const [showDebug, setShowDebug] = useState(false)
  const [countdown, setCountdown] = useState(null)

  useEffect(() => {
    loadDebugInfo()
  }, [])

  async function loadDebugInfo() {
    try {
      const templates = await window.electron.dbDebugTemplates()
      setDebugInfo(templates)
    } catch {}
  }

  function startCountdown(seconds) {
    setCountdown(seconds)
    const interval = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) { clearInterval(interval); return null }
        return prev - 1
      })
    }, 1000)
    return interval
  }

  async function startScan() {
    setPhase('scanning')
    setMatchedUser(null)
    setMatchScore(null)
    setBestScore(null)
    setErrorMsg('')
    const timer = startCountdown(30)

    let captureResult
    try {
      captureResult = await window.electron.fpCapture()
      if (!captureResult.success || !captureResult.template) {
        throw new Error('No fingerprint data received')
      }
    } catch (err) {
      clearInterval(timer)
      setCountdown(null)
      setPhase('ready')
      setErrorMsg(err.message || 'Capture failed')
      toast.error('Capture failed: ' + (err.message || 'Unknown'))
      return
    }

    clearInterval(timer)
    setCountdown(null)
    setPhase('matching')

    try {
      const result = await window.electron.dbVerify(captureResult.template)
      if (result.matched && result.user) {
        setMatchedUser(result.user)
        setMatchScore(result.score)
        setPhase('found')
        toast.success('Identity verified!')
      } else {
        setBestScore(result.bestScore ?? 0)
        setPhase('notfound')
        toast.error('No matching record found')
      }
    } catch (err) {
      setPhase('ready')
      setErrorMsg(err.message || 'Matching failed')
      toast.error('Matching error: ' + (err.message || 'Unknown'))
    }
  }

  function reset() {
    setPhase('ready')
    setMatchedUser(null)
    setMatchScore(null)
    setErrorMsg('')
    setCountdown(null)
  }

  const fpState =
    phase === 'scanning' ? 'scanning' :
    phase === 'matching' ? 'scanning' :
    phase === 'found' ? 'success' :
    phase === 'notfound' ? 'error' :
    'idle'

  return (
    <div className="h-full flex overflow-hidden">
      {/* Left panel — scanner */}
      <div className="w-80 shrink-0 flex flex-col items-center justify-center px-8 border-r border-white/5">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center gap-6 w-full"
        >
          <FingerprintAnimation state={fpState} size={180} />

          {/* Status label */}
          <AnimatePresence mode="wait">
            <motion.div
              key={phase}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="text-center"
            >
              <StatusLabel phase={phase} />
              {errorMsg && <p className="text-red-400/70 text-xs mt-2">{errorMsg}</p>}
            </motion.div>
          </AnimatePresence>

          {/* Action button */}
          {(phase === 'ready' || phase === 'notfound') && (
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onClick={startScan}
              className="btn-primary w-full"
            >
              {phase === 'notfound' ? 'Try Again' : 'Scan Fingerprint'}
            </motion.button>
          )}

          {phase === 'found' && (
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onClick={reset}
              className="btn-ghost w-full"
            >
              Scan Another
            </motion.button>
          )}

          {(phase === 'scanning' || phase === 'matching') && (
            <div className="flex flex-col items-center gap-1">
              <div className="text-brand-400 text-xs animate-pulse">
                {phase === 'scanning' ? 'Reading sensor…' : 'Searching database…'}
              </div>
              {phase === 'scanning' && countdown !== null && (
                <div className="text-white/30 text-xs">{countdown}s remaining</div>
              )}
            </div>
          )}
        </motion.div>

        {/* Debug panel */}
        <div className="absolute bottom-4 left-4 right-72 mr-4">
          <button
            onClick={() => { setShowDebug(v => !v); loadDebugInfo() }}
            className="text-xs text-white/20 hover:text-white/50 transition-colors"
          >
            {showDebug ? '▲ Hide debug' : '▼ Debug info'}
          </button>
          {showDebug && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-2 glass rounded-xl p-4 text-xs font-mono space-y-2 max-h-48 overflow-auto"
            >
              {!debugInfo || debugInfo.length === 0 ? (
                <p className="text-red-400">⚠ No fingerprint templates in database</p>
              ) : (
                debugInfo.map(u => (
                  <div key={u.id} className="border-b border-white/5 pb-2 last:border-0">
                    <span className="text-white/60">#{u.id} {u.name}</span>
                    {u.isMock
                      ? <span className="ml-2 text-yellow-400">⚠ MOCK template — must re-register with real device</span>
                      : <span className="ml-2 text-green-400">✓ Real template ({u.templateLength} chars)</span>
                    }
                  </div>
                ))
              )}
              <p className="text-white/30 pt-1">Full logs in Electron DevTools console (Ctrl+Shift+I)</p>
            </motion.div>
          )}
        </div>
      </div>

      {/* Right panel — result */}
      <div className="flex-1 flex items-center justify-center overflow-auto px-8 py-6">
        <AnimatePresence mode="wait">
          {phase === 'ready' && (
            <motion.div
              key="placeholder"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-center text-white/20"
            >
              <div className="w-20 h-20 rounded-full border-2 border-dashed border-white/10 flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 opacity-30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M20 21a8 8 0 1 0-16 0" />
                </svg>
              </div>
              <p className="text-sm">User profile will appear here after verification</p>
            </motion.div>
          )}

          {(phase === 'scanning' || phase === 'matching') && (
            <motion.div
              key="searching"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-center"
            >
              <div className="flex gap-2 items-center justify-center mb-3">
                {[0, 1, 2].map((i) => (
                  <motion.div
                    key={i}
                    className="w-2 h-2 rounded-full bg-brand-500"
                    animate={{ y: [-4, 4, -4] }}
                    transition={{ duration: 0.8, delay: i * 0.15, repeat: Infinity }}
                  />
                ))}
              </div>
              <p className="text-white/30 text-sm">
                {phase === 'scanning' ? 'Capturing fingerprint…' : 'Matching against database…'}
              </p>
            </motion.div>
          )}

          {phase === 'found' && matchedUser && (
            <motion.div key="found" className="w-full max-w-lg">
              <UserCard user={matchedUser} score={matchScore} />
            </motion.div>
          )}

          {phase === 'notfound' && (
            <motion.div
              key="notfound"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="text-center"
            >
              <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-red-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="12" cy="12" r="10" />
                  <path d="m15 9-6 6" /><path d="m9 9 6 6" />
                </svg>
              </div>
              <p className="text-white/70 font-semibold mb-1">No Match Found</p>
              <p className="text-white/30 text-sm">This fingerprint is not registered in the system.</p>
              {bestScore !== null && (
                <p className="text-yellow-400/70 text-xs mt-3 font-mono">
                  Best score: {bestScore} — tell the developer this number
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function StatusLabel({ phase }) {
  const map = {
    ready: { text: 'Place finger on sensor', color: 'text-white/50' },
    scanning: { text: 'Hold still… (up to 30 seconds)', color: 'text-brand-400' },
    matching: { text: 'Searching database…', color: 'text-brand-400' },
    found: { text: 'Match found!', color: 'text-green-400' },
    notfound: { text: 'Not recognised', color: 'text-red-400' },
  }
  const s = map[phase] || map.ready
  return <p className={`text-sm font-medium ${s.color}`}>{s.text}</p>
}
