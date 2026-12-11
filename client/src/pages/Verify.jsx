import axios from 'axios'
import React, { useContext, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AppContext } from '../context/AppContext'
import { toast } from 'react-toastify'

const Verify = () => {
    const [searchParams] = useSearchParams()
    const success = searchParams.get('success')
    const transactionId = searchParams.get('transactionId')
    const sessionId = searchParams.get('session_id')

    const { backendUrl, loadCreditsData, token } = useContext(AppContext)
    const navigate = useNavigate()
    const verificationStarted = useRef(false)

    useEffect(() => {
        if (!token || verificationStarted.current) return
        verificationStarted.current = true

        const verifyPayment = async () => {
            if (success === 'false') {
                toast.info('Payment was cancelled. No credits were added.')
                navigate('/buy', { replace: true })
                return
            }

            if (!transactionId || !sessionId) {
                toast.error('Payment verification details are missing.')
                navigate('/', { replace: true })
                return
            }

            try {
                const { data } = await axios.post(
                    `${backendUrl}/api/user/verify-stripe`,
                    { transactionId, sessionId },
                    { headers: { token } }
                )

                if (data.success) {
                    toast.success(data.message)
                    await loadCreditsData()
                } else {
                    toast.error(data.message || 'Payment could not be verified.')
                }
            } catch (error) {
                toast.error(error.response?.data?.message || 'Unable to verify payment.')
            } finally {
                navigate('/', { replace: true })
            }
        }

        verifyPayment()
    }, [token, success, transactionId, sessionId, backendUrl, loadCreditsData, navigate])

    return (
        <div className='min-h-[60vh] flex flex-col items-center justify-center gap-4'>
            <div className='w-20 h-20 border-4 border-gray-300 border-t-4 border-t-primary rounded-full animate-spin' />
            <p className='text-gray-600'>Verifying your payment securely...</p>
        </div>
    )
}

export default Verify
