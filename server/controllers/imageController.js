
import axios from 'axios'
import fs from 'fs'
import FormData from 'form-data'
import { InferenceClient } from '@huggingface/inference'
import userModel from '../models/userModel.js'

const CLIPDROP_URL = 'https://clipdrop-api.co/text-to-image/v1'
const MAX_PROMPT_LENGTH = 1000

const imageProvider = (
    process.env.IMAGE_PROVIDER || 'auto'
).toLowerCase()

const hfClient = process.env.HF_TOKEN
    ? new InferenceClient(process.env.HF_TOKEN)
    : null

// Provider 1: Clipdrop
const generateWithClipdrop = async (prompt) => {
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

    const contentType = response.headers['content-type'] || ''

    if (!contentType.startsWith('image/')) {
        throw new Error('Clipdrop returned an invalid image.')
    }

    return {
        resultImage: `data:${contentType};base64,${
            Buffer.from(response.data).toString('base64')
        }`,
        provider: 'clipdrop',
    }
}

// Provider 2: Hugging Face
const generateWithHuggingFace = async (prompt) => {
    if (!hfClient) {
        throw new Error('Hugging Face API is not configured.')
    }

    const image = await hfClient.textToImage({
        model: process.env.HF_IMAGE_MODEL ||
            'black-forest-labs/FLUX.1-dev',
        inputs: prompt,
    })

    const contentType = image.type || 'image/png'

    if (!contentType.startsWith('image/')) {
        throw new Error('Hugging Face returned an invalid image.')
    }

    const buffer = Buffer.from(await image.arrayBuffer())

    return {
        resultImage: `data:${contentType};base64,${buffer.toString('base64')}`,
        provider: 'huggingface',
    }
}

// Select and execute providers
const generateUsingProviders = async (prompt) => {
    let providers = []

    if (imageProvider === 'clipdrop') {
        providers = ['clipdrop']
    } else if (imageProvider === 'huggingface') {
        providers = ['huggingface']
    } else if (imageProvider === 'auto') {
        providers = ['clipdrop', 'huggingface']
    } else {
        throw new Error('Invalid IMAGE_PROVIDER configuration.')
    }

    const errors = []

    for (const provider of providers) {
        try {
            if (provider === 'clipdrop') {
                if (!process.env.CLIPDROP_API) {
                    throw new Error('Clipdrop key is not configured.')
                }

                return await generateWithClipdrop(prompt)
            }

            if (provider === 'huggingface') {
                if (!hfClient) {
                    throw new Error('Hugging Face token is not configured.')
                }

                return await generateWithHuggingFace(prompt)
            }
        } catch (error) {
            console.error(
                `${provider} image generation failed:`,
                error.message
            )

            errors.push(provider)
        }
    }

    throw new Error(
        `All configured image providers failed: ${errors.join(', ')}`
    )
}

// Main image-generation controller
export const generateImage = async (req, res) => {
    const userId = req.body.userId
    const prompt = typeof req.body.prompt === 'string'
        ? req.body.prompt.trim()
        : ''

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

    const hasClipdrop = Boolean(process.env.CLIPDROP_API)
    const hasHuggingFace = Boolean(hfClient)

    const hasProvider = imageProvider === 'auto'
        ? hasClipdrop || hasHuggingFace
        : imageProvider === 'clipdrop'
            ? hasClipdrop
            : imageProvider === 'huggingface'
                ? hasHuggingFace
                : false

    if (!hasProvider) {
        return res.status(503).json({
            success: false,
            message: 'No configured image-generation provider is available.',
        })
    }

    let reservedUser

    try {
        // Reserve one credit atomically.
        reservedUser = await userModel.findOneAndUpdate(
            { _id: userId, creditBalance: { $gt: 0 } },
            { $inc: { creditBalance: -1 } },
            { new: true }
        )

        if (!reservedUser) {
            const userExists = await userModel.exists({ _id: userId })

            if (!userExists) {
                return res.status(404).json({
                    success: false,
                    message: 'User account was not found.',
                })
            }

            const latestUser = await userModel.findById(userId)
                .select('creditBalance')

            return res.status(403).json({
                success: false,
                message: 'Insufficient credits.',
                creditBalance: latestUser?.creditBalance ?? 0,
            })
        }

        // Try primary and fallback providers.
        const generated = await generateUsingProviders(prompt)

        return res.status(200).json({
            success: true,
            message: 'Image generated successfully.',
            resultImage: generated.resultImage,
            provider: generated.provider,
            creditBalance: reservedUser.creditBalance,
        })

    } catch (error) {
        // Refund reserved credit if generation fails.
        if (reservedUser) {
            try {
                await userModel.updateOne(
                    { _id: userId },
                    { $inc: { creditBalance: 1 } }
                )
            } catch (refundError) {
                console.error(
                    'Credit refund failed:',
                    refundError.message
                )
            }
        }

        console.error('Image generation error:', error.message)

        return res.status(502).json({
            success: false,
            message: 'Image generation failed. Your reserved credit has been returned.',
        })
    }
}
