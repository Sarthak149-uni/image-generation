
import React, { useContext, useEffect, useState } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import { AppContext } from '../context/AppContext'

const AdminBilling = () => {
    const { backendUrl, token } = useContext(AppContext)

    const [requests, setRequests] = useState([])
    const [loading, setLoading] = useState(true)
    const [processing, setProcessing] = useState('')

    const headers = { headers: { token } }

    const loadRequests = async () => {
        try {
            setLoading(true)

            const { data } = await axios.get(
                `${backendUrl}/api/billing/admin/upi-requests`,
                headers
            )

            if (data.success) {
                setRequests(data.requests)
            }
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                'Unable to load admin requests.'
            )
        } finally {
            setLoading(false)
        }
    }

    const reviewRequest = async (transactionId, action) => {
        const message = action === 'APPROVE'
            ? 'Confirm that you have verified this payment in your UPI app?'
            : 'Are you sure you want to reject this request?'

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
                await loadRequests()
            } else {
                toast.error(data.message)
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
        if (token) loadRequests()
    }, [token])

    return (
        <div className="min-h-[80vh] py-12">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h1 className="text-3xl font-bold">
                        UPI Payment Administration
                    </h1>
                    <p className="text-gray-500 mt-2">
                        Review and manage pending payment requests.
                    </p>
                </div>

                <button
                    onClick={loadRequests}
                    className="bg-blue-600 text-white px-5 py-2 rounded-lg"
                >
                    Refresh
                </button>
            </div>

            {loading ? (
                <p>Loading requests...</p>
            ) : requests.length === 0 ? (
                <div className="bg-white border rounded-xl p-8 text-center">
                    <h2 className="font-semibold text-xl">
                        No pending payments
                    </h2>
                    <p className="text-gray-500 mt-2">
                        New UPI requests will appear here.
                    </p>
                </div>
            ) : (
                <div className="grid gap-5">
                    {requests.map((item) => (
                        <div
                            key={item._id}
                            className="bg-white border rounded-xl p-6 shadow-sm"
                        >
                            <div className="flex justify-between flex-wrap gap-3">
                                <div>
                                    <h2 className="text-xl font-bold">
                                        {item.plan}
                                    </h2>
                                    <p className="text-sm text-gray-500">
                                        {item.userId?.name} · {item.userId?.email}
                                    </p>
                                </div>

                                <span className="text-amber-600 font-semibold">
                                    PENDING
                                </span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-6">
                                <div>
                                    <p className="text-gray-400 text-xs">
                                        Amount
                                    </p>
                                    <p className="font-semibold">
                                        ₹{item.amount}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-gray-400 text-xs">
                                        Credits
                                    </p>
                                    <p className="font-semibold">
                                        {item.credits}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-gray-400 text-xs">
                                        UPI Reference
                                    </p>
                                    <p className="font-semibold break-all">
                                        {item.utr}
                                    </p>
                                </div>
                            </div>

                            <p className="text-xs text-gray-400 mt-4">
                                Submitted: {new Date(
                                    item.createdAt
                                ).toLocaleString()}
                            </p>

                            <div className="flex gap-3 mt-6">
                                <button
                                    disabled={processing === item._id}
                                    onClick={() => reviewRequest(
                                        item._id, 'APPROVE'
                                    )}
                                    className="bg-green-600 text-white
                                    px-5 py-2 rounded-lg disabled:opacity-50"
                                >
                                    Approve
                                </button>

                                <button
                                    disabled={processing === item._id}
                                    onClick={() => reviewRequest(
                                        item._id, 'REJECT'
                                    )}
                                    className="bg-red-600 text-white
                                    px-5 py-2 rounded-lg disabled:opacity-50"
                                >
                                    Reject
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}

export default AdminBilling
