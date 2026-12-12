import React, { useContext, useEffect, useState } from 'react'
import axios from 'axios'
import { AppContext } from '../context/AppContext'

const Workspace = () => {
  const { token, backendUrl, user, setUser, loadCreditsData } = useContext(AppContext)
  const [stats, setStats] = useState({ total: 0, favorites: 0, trashed: 0, last7Days: 0 })
  const [trash, setTrash] = useState([])
  const [name, setName] = useState(user?.name || '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const headers = { token }

  const loadWorkspace = async () => {
    try {
      const [statsResponse, trashResponse] = await Promise.all([
        axios.get(backendUrl + '/api/image/workspace-stats', { headers }),
        axios.get(backendUrl + '/api/image/trash', { headers })
      ])
      if (statsResponse.data.success) setStats(statsResponse.data.stats)
      if (trashResponse.data.success) setTrash(trashResponse.data.images || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load workspace data.')
    }
  }

  useEffect(() => { loadWorkspace() }, [token, backendUrl])
  useEffect(() => { if (user?.name) setName(user.name) }, [user?.name])

  const saveProfile = async (event) => {
    event.preventDefault()
    setBusy(true); setError(''); setMessage('')
    try {
      const { data } = await axios.patch(backendUrl + '/api/user/profile', { name }, { headers })
      if (data.success) {
        setUser(current => ({ ...current, ...data.user }))
        setMessage('Profile updated successfully.')
        await loadCreditsData()
      }
    } catch (err) { setError(err.response?.data?.message || 'Unable to update profile.') }
    finally { setBusy(false) }
  }

  const savePassword = async (event) => {
    event.preventDefault()
    setBusy(true); setError(''); setMessage('')
    try {
      const { data } = await axios.patch(backendUrl + '/api/user/password', { currentPassword, newPassword }, { headers })
      if (data.success) { setMessage(data.message); setCurrentPassword(''); setNewPassword('') }
    } catch (err) { setError(err.response?.data?.message || 'Unable to update password.') }
    finally { setBusy(false) }
  }

  const restore = async (id) => {
    try {
      await axios.patch(backendUrl + '/api/image/trash/' + id + '/restore', {}, { headers })
      setTrash(items => items.filter(item => item._id !== id))
      await loadWorkspace()
      setMessage('Image restored to your gallery.')
    } catch (err) { setError(err.response?.data?.message || 'Unable to restore image.') }
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-1 py-10">
      <div className="mb-8">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-blue-600">SentroxAI account</p>
        <h1 className="text-3xl font-bold text-gray-900 sm:text-4xl">Your workspace</h1>
        <p className="mt-2 text-sm text-gray-500">Manage your account, review your creative activity and recover deleted images.</p>
      </div>
      {message && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

      <section className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Images saved', stats.total], ['Favorites', stats.favorites],
          ['Created in 7 days', stats.last7Days], ['In trash', stats.trashed]
        ].map(([label, value]) => <div key={label} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-gray-500">{label}</p>
          <p className="mt-2 text-3xl font-bold text-gray-900">{value}</p>
        </div>)}
      </section>

      <section className="mb-6 grid gap-6 lg:grid-cols-2">
        <form onSubmit={saveProfile} className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-gray-900">Profile settings</h2>
          <p className="mb-5 mt-1 text-sm text-gray-500">Update the name displayed in your account.</p>
          <label className="mb-2 block text-xs font-semibold text-gray-600">Full name</label>
          <input value={name} onChange={e => setName(e.target.value)} maxLength={80} required className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-blue-500" />
          <label className="mb-2 mt-4 block text-xs font-semibold text-gray-600">Email address</label>
          <input value={user?.email || 'Email unavailable'} disabled className="w-full rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 text-sm text-gray-500" />
          <button disabled={busy || !name.trim()} className="mt-5 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{busy ? 'Saving…' : 'Save profile'}</button>
        </form>

        <form onSubmit={savePassword} className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-gray-900">Change password</h2>
          <p className="mb-5 mt-1 text-sm text-gray-500">Confirm your current password before choosing a new one.</p>
          <label className="mb-2 block text-xs font-semibold text-gray-600">Current password</label>
          <input type="password" autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-blue-500" />
          <label className="mb-2 mt-4 block text-xs font-semibold text-gray-600">New password (8+ characters)</label>
          <input type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={e => setNewPassword(e.target.value)} required className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-blue-500" />
          <button disabled={busy || !currentPassword || newPassword.length < 8} className="mt-5 rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-700 hover:border-blue-400 disabled:opacity-50">{busy ? 'Updating…' : 'Update password'}</button>
        </form>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-bold text-gray-900">Recently deleted</h2><p className="mt-1 text-sm text-gray-500">Restore images to your gallery. Items remain here until restored.</p></div>
          <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600">{trash.length} items</span>
        </div>
        {trash.length === 0 ? <p className="rounded-xl bg-gray-50 px-4 py-8 text-center text-sm text-gray-500">Your trash is empty.</p> : <div className="divide-y divide-gray-100">
          {trash.map(item => <div key={item._id} className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div className="min-w-0"><p className="line-clamp-2 text-sm font-medium text-gray-800">{item.prompt}</p><p className="mt-1 text-xs text-gray-400">Deleted {new Date(item.deletedAt).toLocaleString()}</p></div>
            <button type="button" onClick={() => restore(item._id)} className="shrink-0 rounded-lg border border-blue-200 px-4 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50">Restore image</button>
          </div>)}
        </div>}
      </section>
    </main>
  )
}

export default Workspace
