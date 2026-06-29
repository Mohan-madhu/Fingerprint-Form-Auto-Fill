import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import FingerprintAnimation from '../components/FingerprintAnimation'

const STEPS = ['Personal', 'Banking', 'Address', 'Fingerprint']

const INITIAL_FORM = {
  name: '', email: '', phone: '',
  account_number: '', bank_name: '', branch_name: '', ifsc_code: '',
  pin_code: '', address: '',
}

export default function Register() {
  const [step, setStep] = useState(0)
  const [form, setForm] = useState(INITIAL_FORM)
  const [errors, setErrors] = useState({})
  const [fpState, setFpState] = useState('idle')   // idle | scanning | success | error
  const [fpTemplate, setFpTemplate] = useState(null)
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)
  const [countdown, setCountdown] = useState(null)

  const set = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }))
    setErrors((er) => ({ ...er, [field]: '' }))
  }

  // ── Validation — only fingerprint is mandatory, all other fields optional ──
  function validate() {
    const e = {}
    if (step === 0) {
      if (form.email.trim() && !/\S+@\S+\.\S+/.test(form.email)) e.email = 'Enter a valid email'
      if (form.phone.trim() && !/^\d{10}$/.test(form.phone)) e.phone = 'Must be 10 digits'
    }
    if (step === 1) {
      if (form.ifsc_code.trim() && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(form.ifsc_code.toUpperCase())) {
        e.ifsc_code = 'Invalid IFSC (e.g. SBIN0001234)'
      }
    }
    if (step === 2) {
      if (form.pin_code.trim() && !/^\d{6}$/.test(form.pin_code)) e.pin_code = 'Must be 6 digits'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function next() {
    if (validate()) setStep((s) => s + 1)
  }

  // ── Fingerprint capture ──────────────────────────────────────────────────
  async function captureFingerprint() {
    setFpState('scanning')
    setFpTemplate(null)

    // countdown timer
    let secs = 30
    setCountdown(secs)
    const timer = setInterval(() => {
      secs -= 1
      setCountdown(secs <= 0 ? null : secs)
      if (secs <= 0) clearInterval(timer)
    }, 1000)

    try {
      const result = await window.electron.fpCapture()
      clearInterval(timer)
      setCountdown(null)
      if (result.success && result.template) {
        setFpTemplate(result.template)
        setFpState('success')
        toast.success(`Fingerprint captured! Quality: ${result.quality}%`)
      } else {
        throw new Error('No template returned')
      }
    } catch (err) {
      clearInterval(timer)
      setCountdown(null)
      setFpState('error')
      toast.error('Capture failed: ' + (err.message || 'Unknown error'))
      setTimeout(() => setFpState('idle'), 2000)
    }
  }

  // ── Save ─────────────────────────────────────────────────────────────────
  async function saveUser() {
    if (!fpTemplate) {
      toast.error('Please capture fingerprint first')
      return
    }
    setSaving(true)
    try {
      const result = await window.electron.dbRegister({
        ...form,
        ifsc_code: form.ifsc_code.toUpperCase(),
        template: fpTemplate,
      })
      if (result.success) {
        setDone(true)
        toast.success('User registered successfully!')
      }
    } catch (err) {
      toast.error(err.message || 'Registration failed')
    } finally {
      setSaving(false)
    }
  }

  function reset() {
    setStep(0)
    setForm(INITIAL_FORM)
    setErrors({})
    setFpState('idle')
    setFpTemplate(null)
    setDone(false)
  }

  // ── Success screen ────────────────────────────────────────────────────────
  if (done) {
    return (
      <div className="h-full flex items-center justify-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="text-center"
        >
          <div className="w-20 h-20 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-5">
            <svg className="w-10 h-10 text-green-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Registration Complete</h2>
          <p className="text-white/50 text-sm mb-7">{form.name} has been enrolled successfully.</p>
          <button onClick={reset} className="btn-primary">Register Another User</button>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Step indicator */}
      <div className="shrink-0 px-8 pt-5 pb-4">
        <div className="flex items-center gap-0 max-w-xl mx-auto">
          {STEPS.map((label, i) => (
            <div key={i} className="flex items-center flex-1 last:flex-none">
              <div className="flex flex-col items-center gap-1">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                  i < step ? 'bg-brand-600 text-white' :
                  i === step ? 'bg-brand-500 text-white ring-2 ring-brand-400/40' :
                  'bg-white/5 text-white/30'
                }`}>
                  {i < step ? '✓' : i + 1}
                </div>
                <span className={`text-xs font-medium transition-colors duration-300 ${i === step ? 'text-brand-400' : i < step ? 'text-white/60' : 'text-white/25'}`}>
                  {label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div className={`flex-1 h-px mx-3 mb-4 transition-colors duration-300 ${i < step ? 'bg-brand-600' : 'bg-white/10'}`} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Form area */}
      <div className="flex-1 overflow-auto px-8 pb-6">
        <div className="max-w-xl mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
            >
              {step === 0 && <StepPersonal form={form} set={set} errors={errors} />}
              {step === 1 && <StepBanking form={form} set={set} errors={errors} />}
              {step === 2 && <StepAddress form={form} set={set} errors={errors} />}
              {step === 3 && (
                <StepFingerprint
                  fpState={fpState}
                  fpTemplate={fpTemplate}
                  onCapture={captureFingerprint}
                  countdown={countdown}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Footer buttons */}
      <div className="shrink-0 px-8 pb-6">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <button
            onClick={() => setStep((s) => s - 1)}
            disabled={step === 0}
            className="btn-ghost disabled:opacity-30"
          >
            ← Back
          </button>
          {step < 3 ? (
            <button onClick={next} className="btn-primary">
              Continue →
            </button>
          ) : (
            <button
              onClick={saveUser}
              disabled={!fpTemplate || saving}
              className="btn-primary"
            >
              {saving ? 'Saving…' : '✓ Complete Registration'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Step components ──────────────────────────────────────────────────────────

function StepPersonal({ form, set, errors }) {
  return (
    <div className="space-y-4">
      <SectionHeader title="Personal Details" subtitle="Enter the user's basic information" />
      <Field label="Full Name" error={errors.name}>
        <input className="input-field" placeholder="John Doe" value={form.name} onChange={set('name')} />
      </Field>
      <Field label="Email Address" error={errors.email}>
        <input className="input-field" type="email" placeholder="john@example.com" value={form.email} onChange={set('email')} />
      </Field>
      <Field label="Phone Number" error={errors.phone}>
        <input className="input-field" placeholder="10-digit mobile number" maxLength={10} value={form.phone} onChange={set('phone')} />
      </Field>
    </div>
  )
}

function StepBanking({ form, set, errors }) {
  return (
    <div className="space-y-4">
      <SectionHeader title="Banking Details" subtitle="Enter the user's bank account information" />
      <Field label="Bank Name" error={errors.bank_name}>
        <input className="input-field" placeholder="State Bank of India" value={form.bank_name} onChange={set('bank_name')} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Account Number" error={errors.account_number}>
          <input className="input-field" placeholder="Account number" value={form.account_number} onChange={set('account_number')} />
        </Field>
        <Field label="IFSC Code" error={errors.ifsc_code}>
          <input className="input-field" placeholder="SBIN0001234" value={form.ifsc_code} onChange={set('ifsc_code')} style={{ textTransform: 'uppercase' }} />
        </Field>
      </div>
      <Field label="Branch Name" error={errors.branch_name}>
        <input className="input-field" placeholder="Branch name" value={form.branch_name} onChange={set('branch_name')} />
      </Field>
    </div>
  )
}

function StepAddress({ form, set, errors }) {
  return (
    <div className="space-y-4">
      <SectionHeader title="Address Details" subtitle="Enter the user's residential address" />
      <Field label="PIN Code" error={errors.pin_code}>
        <input className="input-field" placeholder="6-digit PIN code" maxLength={6} value={form.pin_code} onChange={set('pin_code')} />
      </Field>
      <Field label="Full Address" error={errors.address}>
        <textarea
          className="input-field resize-none"
          rows={4}
          placeholder="House no, Street, City, State"
          value={form.address}
          onChange={set('address')}
        />
      </Field>
    </div>
  )
}

function StepFingerprint({ fpState, fpTemplate, onCapture, countdown }) {
  const statusText = {
    idle: 'Click the button below to scan fingerprint',
    scanning: 'Place finger on the sensor and hold still… (up to 30 seconds)',
    success: 'Fingerprint captured successfully!',
    error: 'Scan failed — please try again',
  }
  const statusColor = {
    idle: 'text-white/50',
    scanning: 'text-brand-400',
    success: 'text-green-400',
    error: 'text-red-400',
  }

  return (
    <div className="space-y-4">
      <SectionHeader title="Fingerprint Enrollment" subtitle="Scan the user's fingerprint to complete registration" />

      <div className="glass rounded-2xl p-8 flex flex-col items-center gap-6">
        <FingerprintAnimation state={fpState} size={160} />

        <div className="text-center">
          <p className={`text-sm font-medium ${statusColor[fpState]}`}>
            {statusText[fpState]}
          </p>
          {fpState === 'scanning' && countdown !== null && (
            <p className="text-white/30 text-xs mt-1">{countdown}s remaining</p>
          )}
        </div>

        <button
          onClick={onCapture}
          disabled={fpState === 'scanning' || fpState === 'success'}
          className="btn-primary"
        >
          {fpState === 'scanning'
            ? 'Scanning…'
            : fpState === 'success'
            ? '✓ Fingerprint Ready'
            : 'Scan Fingerprint'}
        </button>

        {fpState === 'success' && (
          <button
            onClick={onCapture}
            className="text-xs text-white/30 hover:text-white/60 transition-colors"
          >
            Re-scan fingerprint
          </button>
        )}
      </div>

      <div className="glass rounded-xl p-4">
        <p className="text-white/30 text-xs leading-relaxed">
          <span className="text-white/50 font-medium">Supported devices:</span> Mantra MFS100, Startek FM220U, SecuGen Hamster, and any RD Service-compatible USB fingerprint scanner. Ensure the device service is running on localhost before scanning.
        </p>
      </div>
    </div>
  )
}

function SectionHeader({ title, subtitle }) {
  return (
    <div className="mb-2">
      <h2 className="text-white font-semibold text-lg">{title}</h2>
      <p className="text-white/40 text-sm">{subtitle}</p>
    </div>
  )
}

function Field({ label, error, children }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {error && <p className="text-red-400 text-xs mt-1">{error}</p>}
    </div>
  )
}
