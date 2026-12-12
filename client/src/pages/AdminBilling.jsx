import React, { useCallback, useContext, useEffect, useState } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import { AppContext } from '../context/AppContext'

const emptyStats = {
    totalUsers: 0,
    pendingPayments: 0,
    approvedPayments: 0,
    rejectedPayments: 0,
    creditsInCirculation: 0,
    approvedRevenue: 0,
    creditsSold: 0
}

const StatCard = ({ label, value, hint, accent = 'blue' }) => {
    const accents = {
        blue: 'border-blue-100 bg-blue-50 text-blue-700',
        amber: 'border-amber-100 bg-amber-50 text-amber-700',
        green: 'border-green-100 bg-green-50 text-green-700',
        violet: 'border-violet-100 bg-violet-50 text-violet-700'
    }

    return (
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">{label}</p>
            <p className="mt-3 text-3xl font-bold text-gray-900">{value}</p>
            <span className={`mt-3 inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${accents[accent]}`}>
                {hint}
            </span>
        </div>
    )
}

const AdminBilling = () => {
    const { backendUrl, token } = useContext(AppContext)
    const [requests, setRequests] = useState([])
    const [stats, setStats] = useState(emptyStats)
    const [loading, setLoading] = useState(true)
    const [processing, setProcessing] = useState('')
    const [activeTab, setActiveTab] = useState('pending')

    const headers = { headers: { token } }

    const loadDashboard = useCallback(async () => {
        if (!token) return
        setLoading(true)

        const [overviewResult, requestsResult] = await Promise.allSettled([
            axios.get(`${backendUrl}/api/billing/admin/overview`, headers),
            axios.get(`${backendUrl}/api/billing/admin/upi-requests`, headers)
        ])

        if (overviewResult.status === 'fulfilled' && overviewResult.value.data.success) {
            setStats({ ...emptyStats, ...overviewResult.value.data.stats })
        } else {
            toast.error(
                overviewResult.reason?.response?.data?.message ||
                'Unable to load dashboard statistics.'
            )
        }

        if (requestsResult.status === 'fulfilled' && requestsResult.value.data.success) {
            setRequests(requestsResult.value.data.requests || [])
        } else {
            toast.error(
                requestsResult.reason?.response?.data?.message ||
                'Unable to load pending payment requests.'
            )
        }

        setLoading(false)
    }, [backendUrl, token])

    const reviewRequest = async (transactionId, action) => {
        const message = action === 'APPROVE'
            ? 'Only approve after checking the payment in your UPI/bank account. Have you verified it?'
            : 'Reject this UPI payment request?'

        if (!window.confirm(message)) return

        try {
            setProcessing(transactionId)
            const { data } = await axios.patch(
                `${backendUrl}/api/billing/admin/upi-requests/${transactionId}`,
                { action },
                headers
            )

            if (data.success) {
                toast.success(data.message)
                await loadDashboard()
            } else {
                toast.error(data.message || 'Unable to review payment.')
            }
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                'Unable to review payment.'
            )
        } finally {
            setProcessing('')
        }
    }

    useEffect(() => {
        loadDashboard()
    }, [loadDashboard])

    const money = (amount) => new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0
    }).format(amount || 0)

    return (
        <main className="min-h-[80vh] py-10">
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                        SENTROXAI CONTROL CENTER
                    </span>
                    <h1 className="mt-3 text-3xl font-bold text-gray-900 sm:text-4xl">
                        Admin Dashboard
                    </h1>
                    <p className="mt-2 text-sm text-gray-500">
                        Monitor platform activity and review UPI credit purchases.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={loadDashboard}
                    disabled={loading}
                    className="rounded-xl bg-gray-900 px-5 py-3 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50"
                >
                    {loading ? 'Refreshing...' : '↻ Refresh dashboard'}
                </button>
            </div>

            <section className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Registered users" value={stats.totalUsers.toLocaleString('en-IN')} hint="All accounts" accent="blue" />
                <StatCard label="Pending UPI requests" value={stats.pendingPayments.toLocaleString('en-IN')} hint="Requires review" accent="amber" />
                <StatCard label="Approved payments" value={stats.approvedPayments.toLocaleString('en-IN')} hint={money(stats.approvedRevenue) + ' verified'} accent="green" />
                <StatCard label="Credits in circulation" value={stats.creditsInCirculation.toLocaleString('en-IN')} hint={stats.creditsSold.toLocaleString('en-IN') + ' credits sold'} accent="violet" />
            </section>

            <section className="rounded-2xl border border-gray-100 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 p-5 sm:p-6">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">Payment management</h2>
                        <p className="mt-1 text-sm text-gray-500">
                            Verify the UTR against your bank or UPI app before approving.
                        </p>
                    </div>
                    <div className="flex rounded-xl bg-gray-100 p-1">
                        <button
                            type="button"
                            onClick={() => setActiveTab('pending')}
                            className={`rounded-lg px-4 py-2 text-sm font-semibold ${activeTab === 'pending' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}
                        >
                            Pending ({requests.length})
                        </button>
                    </div>
                </div>

                {loading ? (
                    <div className="p-10 text-center text-sm text-gray-500">Loading admin data...</div>
                ) : requests.length === 0 ? (
                    <div className="p-12 text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-green-50 text-2xl">✓</div>
                        <h3 className="mt-4 text-lg font-semibold text-gray-900">All caught up</h3>
                        <p className="mt-1 text-sm text-gray-500">There are no pending UPI payment requests.</p>
                    </div>
                ) : (
                    <div className="divide-y divide-gray-100">
                        {requests.map((item) => (
                            <article key={item._id} className="p-5 sm:p-6">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="text-lg font-bold text-gray-900">{item.plan} plan</h3>
                                            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">PENDING</span>
                                        </div>
                                        <p className="mt-1 text-sm text-gray-500">
                                            {item.userId?.name || 'Unknown user'} · {item.userId?.email || 'No email'}
                                        </p>
                                    </div>
                                    <p className="text-xl font-bold text-gray-900">{money(item.amount)}</p>
                                </div>

                                <div className="mt-5 grid gap-4 rounded-xl bg-gray-50 p-4 sm:grid-cols-3">
                                    <div>
                                        <p className="text-xs text-gray-500">Credits requested</p>
                                        <p className="mt-1 font-semibold text-gray-900">{Number(item.credits || 0).toLocaleString('en-IN')}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500">UPI transaction reference (UTR)</p>
                                        <p className="mt-1 break-all font-mono text-sm font-semibold text-gray-900">{item.utr}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500">Submitted</p>
                                        <p className="mt-1 text-sm font-semibold text-gray-900">
                                            {item.createdAt ? new Date(item.createdAt).toLocaleString('en-IN') : '—'}
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-5 flex flex-wrap gap-3">
                                    <button
                                        type="button"
                                        disabled={processing === item._id}
                                        onClick={() => reviewRequest(item._id, 'APPROVE')}
                                        className="rounded-xl bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                                    >
                                        {processing === item._id ? 'Processing...' : 'Approve & add credits'}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={processing === item._id}
                                        onClick={() => reviewRequest(item._id, 'REJECT')}
                                        className="rounded-xl border border-red-200 px-5 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                                    >
                                        Reject request
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            <p className="mt-5 text-xs leading-5 text-gray-400">
                Security note: this page is protected by server-side admin authorization. Approve a request only after independently confirming the UTR and received amount in your payment account.
            </p>
        </main>
    )
}

export default AdminBilling
