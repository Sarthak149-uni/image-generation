import axios from 'axios'
import FormData from 'form-data'
import userModel from '../models/userModel.js'

const CLIPDROP_URL = 'https://clipdrop-api.co/text-to-image/v1'
const MAX_PROMPT_LENGTH = 1000

// Generate an image only after atomically reserving one user credit.
export const generateImage = async (req, res) => {
  const userId = req.body.userId
  const prompt = typeof req.body.prompt === 'string' ? req.body.prompt.trim() : ''

  if (!userId || !prompt) {
    return res.status(400).json({
      success: false,
      message: 'A valid prompt is required.',
    })
  }

  if (prompt.length > MAX_PROMPT_LENGTH) {
    return res.status(400).json({
      success: false,
      message: `Prompt must be ${MAX_PROMPT_LENGTH} characters or fewer.`,
    })
  }

  if (!process.env.CLIPDROP_API) {
    console.error('CLIPDROP_API is not configured.')
    return res.status(503).json({
      success: false,
      message: 'Image generation is temporarily unavailable. Please try again later.',
    })
  }

  // The conditional update prevents concurrent requests from spending the
  // same final credit more than once.
  let reservedUser

  try {
    reservedUser = await userModel.findOneAndUpdate(
      { _id: userId, creditBalance: { $gt: 0 } },
      { $inc: { creditBalance: -1 } },
      { new: true }
    )

    if (!reservedUser) {
      const userExists = await userModel.exists({ _id: userId })
      if (!userExists) {
        return res.status(404).json({ success: false, message: 'User account was not found.' })
      }

      const latestUser = await userModel.findById(userId).select('creditBalance')
      return res.status(403).json({
        success: false,
        message: 'You do not have enough credits. Please purchase a plan to continue.',
        creditBalance: latestUser?.creditBalance ?? 0,
      })
    }

    const formData = new FormData()
    formData.append('prompt', prompt)

    const response = await axios.post(CLIPDROP_URL, formData, {
      headers: {
        ...formData.getHeaders(),
        'x-api-key': process.env.CLIPDROP_API,
      },
      responseType: 'arraybuffer',
      timeout: 60000,
      maxContentLength: 15 * 1024 * 1024,
      maxBodyLength: 2 * 1024 * 1024,
    })

    const contentType = response.headers['content-type'] || 'image/png'
    if (!contentType.startsWith('image/')) {
      throw new Error('The image provider returned an unexpected response.')
    }

    const base64Image = Buffer.from(response.data).toString('base64')
    const resultImage = `data:${contentType};base64,${base64Image}`

    return res.status(200).json({
      success: true,
      message: 'Image generated successfully.',
      resultImage,
      creditBalance: reservedUser.creditBalance,
    })
  } catch (error) {
    // If the provider fails after the credit reservation, return the credit.
    if (reservedUser) {
      try {
        await userModel.updateOne({ _id: userId }, { $inc: { creditBalance: 1 } })
      } catch (refundError) {
        console.error('Credit refund failed after image generation error:', refundError.message)
      }
    }

    const providerStatus = error.response?.status
    if (providerStatus) {
      console.error('Clipdrop request failed:', providerStatus)
    } else {
      console.error('Image generation failed:', error.message)
    }

    const statusCode = error.code === 'ECONNABORTED' ? 504 : 502
    return res.status(statusCode).json({
      success: false,
      message: error.code === 'ECONNABORTED'
        ? 'Image generation timed out. Your credit has been returned; please try again.'
        : 'Image generation failed. Your credit has been returned; please try again.',
    })
  }
}
