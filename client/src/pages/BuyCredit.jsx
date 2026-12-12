
import React, { useContext, useEffect, useState } from 'react'
import { plans } from '../assets/assets'
import { AppContext } from '../context/AppContext'
import { toast } from 'react-toastify'
import axios from 'axios'
import { motion } from 'framer-motion'

const BuyCredit = () => {
    const {
        backendUrl,
        loadCreditsData,
        user,
        token,
        setShowLogin
    } = useContext(AppContext)

    const [selectedPlan, setSelectedPlan] = useState(null)
    const [utr, setUtr] = useState('')
    const [transactions, setTransactions] = useState([])
    const [loading, setLoading] = useState(false)
    const [paymentMethod, setPaymentMethod] = useState('')

    const upiId = import.meta.env.VITE_UPI_ID
    const payeeName = import.meta.env.VITE_UPI_PAYEE_NAME
    const qrImage = import.meta.env.VITE_UPI_QR_IMAGE_URL || '/upi-qr.png'

    const headers = { headers: { token } }

    const loadTransactions = async () => {
        if (!token) return

        try {
            const { data } = await axios.get(
                `${backendUrl}/api/billing/transactions`,
                headers
            )

            if (data.success) {
                setTransactions(data.transactions)
            }
        } catch (error) {
            toast.error('Unable to load transaction history.')
        }
    }

    useEffect(() => {
        if (token) loadTransactions()
    }, [token])

    // Free demo checkout
    const handleDemoPurchase = async (planId) => {
        if (!user) {
            setShowLogin(true)
            return
        }

        try {
            setLoading(true)

            const { data } = await axios.post(
                `${backendUrl}/api/billing/demo-purchase`,
                { planId },
                headers
            )

            if (data.success) {
                toast.success(
                    `${data.creditsAdded} demo credits added!`
                )

                await loadCreditsData()
                await loadTransactions()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                'Demo checkout failed.'
            )
        } finally {
            setLoading(false)
        }
    }

    // Open UPI payment app
    const openUPI = (plan) => {
        if (!user) {
            setShowLogin(true)
            return
        }

        if (!upiId) {
            toast.error('UPI payment is not configured yet.')
            return
        }

        setSelectedPlan(plan)
        setUtr('')
        setPaymentMethod('UPI')
    }

    const openUPIApp = () => {
        if (!selectedPlan) return

        const params = new URLSearchParams({
            pa: upiId,
            pn: payeeName || 'SentroxAI',
            am: String(selectedPlan.price),
            cu: 'INR',
            tn: `SentroxAI ${selectedPlan.id} Credits`
        })

        window.location.href = `upi://pay?${params.toString()}`
    }

    // Submit payment reference for manual verification
    const submitUPIRequest = async (e) => {
        e.preventDefault()

        if (!selectedPlan || !utr.trim()) {
            toast.error('Enter your UPI transaction reference.')
            return
        }

        try {
            setLoading(true)

            const { data } = await axios.post(
                `${backendUrl}/api/billing/upi-request`,
                {
                    planId: selectedPlan.id,
                    utr: utr.trim()
                },
                headers
            )

            if (data.success) {
                toast.success(data.message)
                setSelectedPlan(null)
                setPaymentMethod('')
                setUtr('')
                await loadTransactions()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                'Unable to submit UPI request.'
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <motion.div
            className="min-h-[80vh] text-center pt-14 mb-12"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
        >
            <div className="inline-block border border-blue-200
                bg-blue-50 text-blue-600 px-8 py-2
                rounded-full mb-5 text-sm">
                SentroxAI Credit Plans
            </div>

            <h1 className="text-3xl font-bold text-gray-800 mb-3">
                Choose Your Plan
            </h1>

            <p className="text-gray-500 mb-10">
                Generate more AI images with SentroxAI credits.
            </p>

            {/* Pricing plans */}
            <div className="flex flex-wrap justify-center gap-6">
                {plans.map((plan) => (
                    <div
                        key={plan.id}
                        className="bg-white border rounded-2xl
                        shadow-sm p-7 w-full max-w-xs
                        text-left hover:shadow-lg transition-all"
                    >
                        <h2 className="text-xl font-bold text-gray-800">
                            {plan.id}
                        </h2>

                        <p className="text-gray-500 text-sm mt-2">
                            {plan.desc}
                        </p>

                        <div className="mt-6">
                            <span className="text-3xl font-bold">
                                ₹{plan.price}
                            </span>
                            <span className="text-gray-500">
                                {' '}/ package
                            </span>
                        </div>

                        <p className="text-blue-600 font-semibold mt-2">
                            {plan.credits.toLocaleString()} Credits
                        </p>

                        <button
                            disabled={loading}
                            onClick={() =>
                                handleDemoPurchase(plan.id)
                            }
                            className="w-full bg-blue-600 text-white
                            rounded-lg py-3 mt-7 font-medium
                            hover:bg-blue-700 disabled:opacity-50"
                        >
                            Free Demo Checkout
                        </button>

                        <button
                            disabled={loading}
                            onClick={() => openUPI(plan)}
                            className="w-full border border-gray-300
                            text-gray-700 rounded-lg py-3 mt-3
                            font-medium hover:bg-gray-50
                            disabled:opacity-50"
                        >
                            Pay with UPI
                        </button>

                        <p className="text-xs text-gray-400 mt-3">
                            Demo credits are not purchased credits.
                        </p>
                    </div>
                ))}
            </div>

            {/* UPI payment panel */}
            {paymentMethod === 'UPI' && selectedPlan && (
                <div className="max-w-md mx-auto mt-10
                    bg-white border rounded-2xl p-6 shadow-sm">

                    <h2 className="text-xl font-bold mb-2">
                        Complete UPI Payment
                    </h2>

                    <p className="text-gray-500 text-sm mb-5">
                        Pay ₹{selectedPlan.price} for{' '}
                        {selectedPlan.credits} credits.
                    </p>

                    <img
                        src={qrImage}
                        alt="SentroxAI UPI QR"
                        className="w-48 h-48 object-contain
                        mx-auto border rounded-xl"
                    />

                    <p className="mt-4 font-semibold">
                        {upiId}
                    </p>

                    <button
                        onClick={() =>
                            navigator.clipboard.writeText(upiId)
                        }
                        className="text-blue-600 text-sm mt-2"
                    >
                        Copy UPI ID
                    </button>

                    <button
                        onClick={openUPIApp}
                        className="block w-full bg-green-600
                        text-white rounded-lg py-3 mt-5
                        font-medium hover:bg-green-700"
                    >
                        Open UPI App
                    </button>

                    <form
                        onSubmit={submitUPIRequest}
                        className="mt-6 text-left"
                    >
                        <label className="text-sm font-medium">
                            UPI Transaction Reference / UTR
                        </label>

                        <input
                            value={utr}
                            onChange={(e) => setUtr(e.target.value)}
                            placeholder="Enter your UTR number"
                            className="w-full border rounded-lg
                            px-4 py-3 mt-2 outline-none
                            focus:border-blue-500"
                            required
                        />

                        <button
                            disabled={loading}
                            className="w-full bg-blue-600 text-white
                            rounded-lg py-3 mt-4
                            disabled:opacity-50"
                        >
                            {loading
                                ? 'Submitting...'
                                : 'Submit for Verification'}
                        </button>
                    </form>

                    <p className="text-xs text-amber-600 mt-4">
                        Credits are added only after an administrator
                        verifies your payment.
                    </p>

                    <button
                        onClick={() => {
                            setSelectedPlan(null)
                            setPaymentMethod('')
                        }}
                        className="text-gray-500 text-sm mt-4"
                    >
                        Cancel
                    </button>
                </div>
            )}

            {/* Transaction history */}
            {user && (
                <div className="max-w-4xl mx-auto mt-16 text-left">
                    <h2 className="text-2xl font-bold mb-5">
                        Transaction History
                    </h2>

                    {transactions.length === 0 ? (
                        <p className="text-gray-500">
                            No transactions yet.
                        </p>
                    ) : (
                        <div className="bg-white border rounded-xl
                            overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="p-4 text-left">Plan</th>
                                        <th className="p-4 text-left">Method</th>
                                        <th className="p-4 text-left">Credits</th>
                                        <th className="p-4 text-left">Status</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {transactions.map((item) => (
                                        <tr
                                            key={item._id}
                                            className="border-t"
                                        >
                                            <td className="p-4">{item.plan}</td>
                                            <td className="p-4">
                                                {item.method || 'Legacy'}
                                            </td>
                                            <td className="p-4">
                                                {item.credits}
                                            </td>
                                            <td className="p-4">
                                                {item.status || 'Previous transaction'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}
        </motion.div>
    )
}

export default BuyCredit
