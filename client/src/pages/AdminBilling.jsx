import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import { AppContext } from '../context/AppContext'

const tabs = [
  ['overview', 'Overview', '◫'], ['users', 'Users', '♙'], ['images', 'Image history', '▧'],
  ['payments', 'Payments', '₹'], ['analytics', 'Analytics', '▥'], ['security', 'Security', '◇']
]
const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value) || 0)
const date = value => value ? new Date(value).toLocaleString('en-IN') : '—'
const Stat = ({ label, value, note }) => <div className="admin-stat-card rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"><p className="text-sm text-gray-500">{label}</p><p className="mt-2 text-3xl font-bold tracking-tight text-gray-900">{value}</p>{note && <p className="mt-1 text-xs text-gray-400">{note}</p>}</div>
const Pill = ({ children, good }) => <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${good ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>{children}</span>

export default function AdminBilling() {
  const { backendUrl, token } = useContext(AppContext)
  const [tab, setTab] = useState('overview')
  const [loading, setLoading] = useState(false)
  const [analytics, setAnalytics] = useState({})
  const [users, setUsers] = useState([])
  const [userSearch, setUserSearch] = useState('')
  const [images, setImages] = useState([])
  const [payments, setPayments] = useState([])
  const [paymentFilter, setPaymentFilter] = useState('ALL')
  const [logs, setLogs] = useState([])
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState('')
  const headers = useMemo(() => ({ headers: { token } }), [token])

  const request = useCallback(async (url, config = {}) => {
    const { data } = await axios.get(`${backendUrl}${url}`, { ...headers, ...config })
    if (!data.success) throw new Error(data.message || 'Request failed')
    return data
  }, [backendUrl, headers])

  const loadAnalytics = useCallback(async () => {
    const data = await request('/api/admin/analytics')
    setAnalytics(data.analytics || {})
  }, [request])

  const loadUsers = useCallback(async (search = userSearch) => {
    const data = await request('/api/admin/users', { params: { search, limit: 50 } })
    setUsers(data.users || [])
  }, [request, userSearch])

  const loadImages = useCallback(async () => {
    const data = await request('/api/admin/images', { params: { limit: 30 } })
    setImages(data.images || [])
  }, [request])

  const loadPayments = useCallback(async () => {
    const data = await request('/api/admin/transactions', { params: { limit: 100, ...(paymentFilter === 'ALL' ? {} : { status: paymentFilter }) } })
    setPayments(data.transactions || [])
  }, [request, paymentFilter])

  const loadLogs = useCallback(async () => {
    const data = await request('/api/admin/security/activity')
    setLogs(data.logs || [])
  }, [request])

  const refresh = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      await Promise.all([loadAnalytics(), loadUsers(), loadImages(), loadPayments(), loadLogs()])
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Unable to load admin data. Check that this account has admin access.')
    } finally { setLoading(false) }
  }, [token, loadAnalytics, loadUsers, loadImages, loadPayments, loadLogs])

  useEffect(() => { refresh() }, [refresh])

  const updateUser = async (user, action) => {
    let credits
    if (action === 'ADD_CREDITS' || action === 'SET_CREDITS') {
      const value = window.prompt(action === 'ADD_CREDITS' ? 'How many credits should be added?' : 'Set the new credit balance:', '50')
      if (value === null) return
      credits = Number(value)
      if (!Number.isInteger(credits) || credits < (action === 'ADD_CREDITS' ? 1 : 0)) return toast.error('Enter a valid whole number.')
    } else if (!window.confirm(`${action === 'SUSPEND' ? 'Suspend' : 'Activate'} ${user.email}?`)) return
    try {
      setBusy(user._id)
      const { data } = await axios.patch(`${backendUrl}/api/admin/users/${user._id}`, { action, credits }, headers)
      toast.success(data.message || 'User updated')
      await Promise.all([loadUsers(), loadLogs(), loadAnalytics()])
    } catch (error) { toast.error(error.response?.data?.message || 'Could not update user.') }
    finally { setBusy('') }
  }

  const reviewPayment = async (item, action) => {
    const prompt = action === 'APPROVE'
      ? 'Approve only after independently verifying the UTR and amount in your UPI/bank account. Continue?'
      : 'Reject this payment request?'
    if (!window.confirm(prompt)) return
    try {
      setBusy(item._id)
      const { data } = await axios.patch(`${backendUrl}/api/billing/admin/upi-requests/${item._id}`, { action }, headers)
      if (!data.success) throw new Error(data.message)
      toast.success(data.message)
      await Promise.all([loadPayments(), loadAnalytics(), loadLogs()])
    } catch (error) { toast.error(error.response?.data?.message || error.message || 'Unable to review payment.') }
    finally { setBusy('') }
  }

  const openImage = async item => {
    try {
      const data = await request(`/api/admin/images/${item._id}`)
      setPreview(data.image)
    } catch (error) { toast.error(error.response?.data?.message || 'Unable to load image.') }
  }

  const daily = analytics.dailyImages || []
  const maxDaily = Math.max(1, ...daily.map(x => x.count || 0))
  const filteredPayments = payments

  return <main className="min-h-[80vh] py-8">
    <div className="admin-page-header mb-7 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-blue-100/70 p-6 sm:p-7">
      <div><span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold tracking-wide text-blue-700">SENTROXAI CONTROL CENTER</span><h1 className="mt-3 text-3xl font-bold text-gray-900 sm:text-4xl">Admin dashboard</h1><p className="mt-2 text-sm text-gray-500">Manage users, generated content, payments and platform security.</p><p className="mt-3 inline-flex items-center gap-2 text-xs font-medium text-gray-500"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Connected to SentroxAI API</p></div>
      <button onClick={refresh} disabled={loading} className="rounded-xl bg-gray-900 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{loading ? 'Refreshing…' : '↻ Refresh data'}</button>
    </div>

    <div className="admin-tabbar mb-6 flex gap-2 overflow-x-auto rounded-2xl border border-gray-100 bg-white p-2 shadow-sm" role="tablist" aria-label="Admin dashboard sections">
      {tabs.map(([key, label, icon]) => <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`admin-tab shrink-0 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${tab === key ? 'bg-blue-600 text-white shadow' : 'text-gray-600 hover:bg-gray-50'}`}><span className="mr-2 opacity-80" aria-hidden="true">{icon}</span>{label}</button>)}
    </div>

    {tab === 'overview' && <section>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Registered users" value={(analytics.totalUsers || 0).toLocaleString('en-IN')} note="All accounts" />
        <Stat label="Images generated" value={(analytics.totalImages || 0).toLocaleString('en-IN')} note="Saved generation history" />
        <Stat label="Verified revenue" value={money(analytics.approvedRevenue)} note="Approved UPI payments" />
        <Stat label="Credits in circulation" value={(analytics.creditsInCirculation || 0).toLocaleString('en-IN')} note={`${(analytics.creditsSold || 0).toLocaleString('en-IN')} paid credits sold`} />
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"><h2 className="text-lg font-bold">Recent image activity</h2><p className="mb-5 mt-1 text-sm text-gray-500">Daily generated images · last 30 days</p><div className="flex h-44 items-end gap-1">{daily.slice(-30).map((item, i) => <div key={item._id} title={`${item._id}: ${item.count}`} className="min-w-1 flex-1 rounded-t bg-blue-500/80" style={{ height: `${Math.max(3, item.count / maxDaily * 100)}%` }} />)}</div><p className="mt-3 text-xs text-gray-400">Each bar represents one day. Hover for date and count.</p></div>
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"><h2 className="text-lg font-bold">Platform snapshot</h2><div className="mt-4 space-y-4">{[['Total payment records', analytics.totalPayments || 0], ['Paid credits', (analytics.creditsSold || 0).toLocaleString('en-IN')], ['Active users', users.filter(u => u.isActive !== false).length + ' loaded in current page']].map(([label, value]) => <div key={label} className="flex items-center justify-between border-b border-gray-100 pb-3"><span className="text-sm text-gray-500">{label}</span><strong className="text-gray-900">{value}</strong></div>)}</div></div>
      </div>
    </section>}

    {tab === 'users' && <section className="rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5"><div><h2 className="text-xl font-bold">User management</h2><p className="text-sm text-gray-500">Search accounts, manage credits and suspend abusive accounts.</p></div><form className="flex gap-2" onSubmit={e => { e.preventDefault(); loadUsers(userSearch) }}><input value={userSearch} onChange={e => setUserSearch(e.target.value)} placeholder="Search name or email" className="w-52 rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400" /><button className="rounded-xl bg-gray-900 px-4 py-2 text-sm font-semibold text-white">Search</button></form></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr><th className="p-4">User</th><th className="p-4">Credits</th><th className="p-4">Status</th><th className="p-4">Joined</th><th className="p-4">Actions</th></tr></thead><tbody className="divide-y divide-gray-100">{users.map(user => <tr key={user._id}><td className="p-4"><p className="font-semibold text-gray-900">{user.name}</p><p className="text-xs text-gray-500">{user.email}</p></td><td className="p-4 font-semibold">{(user.creditBalance || 0).toLocaleString('en-IN')}</td><td className="p-4"><Pill good={user.isActive !== false}>{user.isActive === false ? 'Suspended' : 'Active'}</Pill></td><td className="p-4 text-gray-500">{date(user.createdAt)}</td><td className="p-4"><div className="flex flex-wrap gap-2"><button disabled={busy === user._id} onClick={() => updateUser(user, 'ADD_CREDITS')} className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold hover:bg-gray-50 disabled:opacity-40">Add credits</button><button disabled={busy === user._id} onClick={() => updateUser(user, user.isActive === false ? 'ACTIVATE' : 'SUSPEND')} className="rounded-lg border border-red-100 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40">{user.isActive === false ? 'Activate' : 'Suspend'}</button></div></td></tr>)}</tbody></table></div>
      {!users.length && <p className="p-10 text-center text-sm text-gray-500">No matching users.</p>}
    </section>}

    {tab === 'images' && <section className="rounded-2xl border border-gray-100 bg-white shadow-sm"><div className="border-b border-gray-100 p-5"><h2 className="text-xl font-bold">Image generation history</h2><p className="text-sm text-gray-500">Latest saved generations with prompts, owners and provider.</p></div><div className="divide-y divide-gray-100">{images.map(item => <article key={item._id} className="flex flex-wrap items-center justify-between gap-4 p-5"><div className="min-w-0 flex-1"><p className="line-clamp-2 font-medium text-gray-900">{item.prompt}</p><p className="mt-1 text-xs text-gray-500">{item.userId?.name || 'Unknown'} · {item.userId?.email || '—'} · {item.provider || '—'} · {date(item.createdAt)}</p></div><button onClick={() => openImage(item)} className="rounded-xl border border-blue-100 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50">View image</button></article>)}</div>{!images.length && <p className="p-10 text-center text-sm text-gray-500">No image history saved yet.</p>}</section>}

    {tab === 'payments' && <section className="rounded-2xl border border-gray-100 bg-white shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5"><div><h2 className="text-xl font-bold">All payment records</h2><p className="text-sm text-gray-500">UPI requests, approvals and rejections.</p></div><select value={paymentFilter} onChange={e => setPaymentFilter(e.target.value)} className="rounded-xl border border-gray-200 px-3 py-2 text-sm"><option value="ALL">All statuses</option><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option></select></div><div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr><th className="p-4">Customer</th><th className="p-4">Plan / Amount</th><th className="p-4">UTR</th><th className="p-4">Credits</th><th className="p-4">Status</th><th className="p-4">Submitted</th><th className="p-4">Action</th></tr></thead><tbody className="divide-y divide-gray-100">{filteredPayments.map(item => <tr key={item._id}><td className="p-4"><p className="font-semibold">{item.userId?.name || 'Unknown'}</p><p className="text-xs text-gray-500">{item.userId?.email || '—'}</p></td><td className="p-4"><p className="font-semibold">{item.plan}</p><p className="text-gray-500">{money(item.amount)}</p></td><td className="p-4 font-mono text-xs">{item.utr || '—'}</td><td className="p-4">{item.credits}</td><td className="p-4"><Pill good={item.status === 'APPROVED' || item.status === 'COMPLETED'}>{item.status}</Pill></td><td className="p-4 text-xs text-gray-500">{date(item.createdAt)}</td><td className="p-4">{item.status === 'PENDING' ? <div className="flex gap-2"><button disabled={busy === item._id} onClick={() => reviewPayment(item, 'APPROVE')} className="rounded-lg bg-green-600 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-40">Approve</button><button disabled={busy === item._id} onClick={() => reviewPayment(item, 'REJECT')} className="rounded-lg border border-red-100 px-2.5 py-1.5 text-xs font-semibold text-red-600 disabled:opacity-40">Reject</button></div> : '—'}</td></tr>)}</tbody></table></div>{!payments.length && <p className="p-10 text-center text-sm text-gray-500">No payment records found.</p>}</section>}

    {tab === 'analytics' && <section><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Stat label="Users" value={analytics.totalUsers || 0} /><Stat label="Images generated" value={analytics.totalImages || 0} /><Stat label="Payment records" value={analytics.totalPayments || 0} /><Stat label="Approved revenue" value={money(analytics.approvedRevenue)} /></div><div className="mt-6 grid gap-5 lg:grid-cols-2"><div className="rounded-2xl border border-gray-100 bg-white p-6"><h2 className="font-bold">Daily image generations</h2><div className="mt-5 space-y-3">{daily.slice(-14).map(item => <div key={item._id} className="grid grid-cols-[90px_1fr_35px] items-center gap-3 text-xs"><span className="text-gray-500">{item._id}</span><div className="h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-blue-500" style={{ width: `${item.count / maxDaily * 100}%` }} /></div><strong>{item.count}</strong></div>)}</div></div><div className="rounded-2xl border border-gray-100 bg-white p-6"><h2 className="font-bold">Revenue trend · last 30 days</h2><div className="mt-5 space-y-3">{(analytics.dailyRevenue || []).slice(-14).map(item => <div key={item._id} className="flex justify-between border-b border-gray-100 pb-2 text-sm"><span className="text-gray-500">{item._id}</span><strong>{money(item.amount)}</strong></div>)}{!(analytics.dailyRevenue || []).length && <p className="text-sm text-gray-500">No approved revenue in this period.</p>}</div></div></div></section>}

    {tab === 'security' && <section className="rounded-2xl border border-gray-100 bg-white shadow-sm"><div className="border-b border-gray-100 p-5"><h2 className="text-xl font-bold">Security & admin activity</h2><p className="text-sm text-gray-500">Audit trail of sensitive administrator actions.</p></div><div className="divide-y divide-gray-100">{logs.map(log => <article key={log._id} className="flex flex-wrap justify-between gap-3 p-5"><div><p className="font-semibold text-gray-900">{log.action}</p><p className="mt-1 text-xs text-gray-500">{log.adminEmail} · {log.targetType} {log.targetId}</p><p className="mt-1 text-sm text-gray-600">{log.details}</p></div><div className="text-right text-xs text-gray-400"><p>{date(log.createdAt)}</p><p className="mt-1">{log.ipAddress}</p></div></article>)}</div>{!logs.length && <p className="p-10 text-center text-sm text-gray-500">No admin activity recorded yet.</p>}<div className="border-t border-gray-100 bg-amber-50 p-4 text-xs leading-5 text-amber-800">Admin access is checked on the server using ADMIN_EMAIL and a valid JWT. Suspended users are denied access on subsequent API requests. Keep JWT_SECRET and database credentials private; never paste them into GitHub.</div></section>}

    {preview && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setPreview(null)}><div className="max-h-[90vh] w-full max-w-3xl overflow-auto rounded-2xl bg-white p-5" onClick={e => e.stopPropagation()}><div className="mb-3 flex items-center justify-between"><h3 className="font-bold">Generated image</h3><button onClick={() => setPreview(null)} className="rounded-lg px-3 py-1 text-gray-500 hover:bg-gray-100">✕</button></div><img src={preview.imageData} alt={preview.prompt} className="mx-auto max-h-[65vh] rounded-xl object-contain" /><p className="mt-3 text-sm text-gray-600">{preview.prompt}</p></div></div>}
    <p className="mt-5 text-xs leading-5 text-gray-400">Payment approvals must only be performed after independently confirming the UTR and amount in your UPI/bank account. All admin endpoints enforce server-side authorization.</p>
  </main>
}
