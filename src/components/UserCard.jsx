import { motion } from 'framer-motion'

export default function UserCard({ user, score }) {
  if (!user) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className="w-full max-w-lg"
    >
      {/* Match badge */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <span className="text-green-400 text-sm font-semibold">Identity Verified</span>
        </div>
        {score && (
          <span className="text-xs text-white/40 bg-white/5 px-3 py-1 rounded-full border border-white/10">
            Match score: {score}
          </span>
        )}
      </div>

      {/* Card */}
      <div className="glass rounded-2xl overflow-hidden">
        {/* Header strip */}
        <div className="bg-gradient-to-r from-brand-600 to-brand-400 px-6 py-4 flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center text-2xl font-bold text-white">
            {user.name ? user.name.charAt(0).toUpperCase() : '#'}
          </div>
          <div>
            <div className="text-white font-bold text-lg">{user.name || 'Unknown'}</div>
            <div className="text-white/70 text-sm">{user.email}</div>
          </div>
        </div>

        {/* Details grid */}
        <div className="p-6 grid grid-cols-2 gap-4">
          <Field label="Phone" value={user.phone} />
          <Field label="Account Number" value={maskAccount(user.account_number)} />
          <Field label="Bank Name" value={user.bank_name} />
          <Field label="Branch Name" value={user.branch_name} />
          <Field label="IFSC Code" value={user.ifsc_code} />
          <Field label="PIN Code" value={user.pin_code} />
          <div className="col-span-2">
            <Field label="Address" value={user.address} />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-4 flex items-center justify-between">
          <span className="text-white/30 text-xs">
            Registered: {new Date(user.created_at).toLocaleDateString('en-IN', {
              day: '2-digit', month: 'short', year: 'numeric',
            })}
          </span>
          <span className="text-xs text-brand-400 font-medium">ID #{user.id}</span>
        </div>
      </div>
    </motion.div>
  )
}

function Field({ label, value }) {
  return (
    <div>
      <div className="text-white/40 text-xs font-medium uppercase tracking-wider mb-1">{label}</div>
      <div className="text-white text-sm font-medium">{value || '—'}</div>
    </div>
  )
}

function maskAccount(acc) {
  if (!acc) return '—'
  return acc.slice(0, 4) + ' **** **** ' + acc.slice(-4)
}
