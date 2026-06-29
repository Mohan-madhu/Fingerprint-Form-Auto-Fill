import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'

export default function Users() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [deletingId, setDeletingId] = useState(null)

  useEffect(() => { loadUsers() }, [])

  async function loadUsers() {
    setLoading(true)
    try {
      const list = await window.electron.dbGetAllUsers()
      setUsers(list)
    } catch {
      toast.error('Failed to load users')
    } finally {
      setLoading(false)
    }
  }

  async function deleteUser(id, name) {
    if (!window.confirm(`Delete ${name}? This cannot be undone.`)) return
    setDeletingId(id)
    try {
      await window.electron.dbDeleteUser(id)
      setUsers((u) => u.filter((x) => x.id !== id))
      toast.success(`${name} deleted`)
    } catch {
      toast.error('Delete failed')
    } finally {
      setDeletingId(null)
    }
  }

  const filtered = users.filter((u) => {
    const q = search.toLowerCase()
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.account_number?.includes(q) ||
      u.bank_name?.toLowerCase().includes(q)
    )
  })

  return (
    <div className="h-full flex flex-col overflow-hidden px-8 py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 shrink-0">
        <div>
          <h1 className="text-xl font-bold text-white">Registered Users</h1>
          <p className="text-white/40 text-sm mt-0.5">
            {users.length} user{users.length !== 1 ? 's' : ''} enrolled
          </p>
        </div>
        <div className="flex items-center gap-3">
          <input
            className="input-field w-56"
            placeholder="Search name, email, bank…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button onClick={loadUsers} className="btn-ghost py-2.5 px-4 text-sm">
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto glass rounded-2xl">
        {loading ? (
          <div className="h-full flex items-center justify-center text-white/30 text-sm">
            Loading…
          </div>
        ) : filtered.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-white/20 gap-3">
            <svg className="w-12 h-12 opacity-30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="12" cy="8" r="4" /><path d="M20 21a8 8 0 1 0-16 0" />
            </svg>
            <p className="text-sm">{search ? 'No users match your search' : 'No users registered yet'}</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/5">
                {['#', 'Name', 'Email', 'Phone', 'Bank', 'Account', 'Enrolled', ''].map((h) => (
                  <th key={h} className="text-left text-white/30 text-xs font-medium uppercase tracking-wider px-5 py-3 first:pl-6 last:pr-6">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <AnimatePresence>
                {filtered.map((u, i) => (
                  <motion.tr
                    key={u.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ delay: i * 0.03 }}
                    className="border-b border-white/5 hover:bg-white/3 transition-colors group"
                  >
                    <td className="px-5 py-3 pl-6 text-white/30 text-xs">#{u.id}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-brand-600/20 flex items-center justify-center text-brand-400 text-xs font-bold shrink-0">
                          {u.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="text-white text-sm font-medium">{u.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-white/60 text-sm">{u.email}</td>
                    <td className="px-5 py-3 text-white/60 text-sm">{u.phone}</td>
                    <td className="px-5 py-3 text-white/60 text-sm">{u.bank_name}</td>
                    <td className="px-5 py-3 text-white/40 text-xs font-mono">
                      {u.account_number?.slice(0, 4)}…{u.account_number?.slice(-4)}
                    </td>
                    <td className="px-5 py-3 text-white/40 text-xs">
                      {new Date(u.created_at).toLocaleDateString('en-IN', {
                        day: '2-digit', month: 'short', year: 'numeric',
                      })}
                    </td>
                    <td className="px-5 py-3 pr-6">
                      <button
                        onClick={() => deleteUser(u.id, u.name)}
                        disabled={deletingId === u.id}
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-red-400/60 hover:text-red-400 text-xs font-medium disabled:opacity-30"
                      >
                        {deletingId === u.id ? '…' : 'Delete'}
                      </button>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
