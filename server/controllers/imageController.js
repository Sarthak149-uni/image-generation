
import axios from 'axios'
import fs from 'fs'
import FormData from 'form-data'
import { InferenceClient } from '@huggingface/inference'
import userModel from '../models/userModel.js'
import imageHistoryModel from '../models/imageHistoryModel.js'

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

// Provider 3: Cloudflare Workers AI (FLUX.1 Schnell)
const generateWithCloudflare = async (prompt, qualitySteps = 4) => {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;
    const model = process.env.CLOUDFLARE_MODEL ||
        '@cf/black-forest-labs/flux-1-schnell';

    if (!accountId || !apiToken) {
        throw new Error('Cloudflare Workers AI credentials are not configured.');
    }

    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;

    // FLUX.1 Schnell accepts only prompt and steps. Its strict input
    // schema rejects width/height, which causes Cloudflare HTTP 400 errors.
    const response = await axios.post(endpoint, { prompt, steps: qualitySteps }, {
        headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
        },
        timeout: 120000,
        maxContentLength: 15 * 1024 * 1024,
    });

    const imageBase64 = response.data?.result?.image;

    if (!response.data?.success || typeof imageBase64 !== 'string' || !imageBase64) {
        const providerMessage = response.data?.errors?.[0]?.message;
        throw new Error(providerMessage || 'Cloudflare did not return an image.');
    }

    return {
        resultImage: `data:image/png;base64,${imageBase64}`,
        provider: 'cloudflare',
    };
}

// Reference-image generation: FLUX.2 Klein accepts up to four image references.
// This dedicated path never silently falls back to text-only generation.
const generateWithCloudflareReference = async (prompt, referenceImage) => {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;
    const model = process.env.CLOUDFLARE_REFERENCE_MODEL ||
        '@cf/black-forest-labs/flux-2-klein-4b';

    if (!accountId || !apiToken) {
        throw new Error('Cloudflare Workers AI credentials are not configured for reference generation.');
    }

    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(referenceImage || '');
    if (!match) throw new Error('Upload a valid JPG, PNG or WebP reference photo.');
    const imageBuffer = Buffer.from(match[2], 'base64');
    if (!imageBuffer.length || imageBuffer.length > 2 * 1024 * 1024) {
        throw new Error('Reference image must be smaller than 2 MB after resizing.');
    }

    // Use the installed Node form-data package with a Buffer. Passing a
    // Blob/File to this package causes "source.on is not a function".
    const formData = new FormData();
    formData.append('prompt', prompt);
    formData.append('input_image_0', imageBuffer, {
        filename: 'sentrox-reference.' +
            (match[1] === 'image/jpeg' ? 'jpg' : match[1].split('/')[1]),
        contentType: match[1],
    });
    formData.append('width', '1024');
    formData.append('height', '1024');

    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;
    let responseData = {};
    let responseStatus = 0;
    try {
        const response = await axios.post(endpoint, formData, {
            headers: {
                ...formData.getHeaders(),
                Authorization: `Bearer ${apiToken}`,
            },
            timeout: 180000,
            maxBodyLength: 5 * 1024 * 1024,
            maxContentLength: 15 * 1024 * 1024,
        });
        responseData = response.data || {};
        responseStatus = response.status;
    } catch (error) {
        responseData = error.response?.data || {};
        responseStatus = error.response?.status || 0;
        const providerMessage = responseData?.errors?.map(item => item.message).filter(Boolean).join('; ');
        throw new Error(providerMessage || error.message || `Cloudflare reference generation failed (HTTP ${responseStatus}).`);
    }
    const imageBase64 = responseData?.result?.image;
    if (responseStatus < 200 || responseStatus >= 300 || !responseData?.success ||
        typeof imageBase64 !== 'string' || !imageBase64) {
        const providerMessage = responseData?.errors?.map(item => item.message).filter(Boolean).join('; ');
        throw new Error(providerMessage || `Cloudflare reference generation failed (HTTP ${responseStatus}).`);
    }

    return {
        resultImage: `data:image/png;base64,${imageBase64}`,
        provider: 'cloudflare-flux2-reference',
    };
}

// Select and execute providers
const generateUsingProviders = async (prompt, qualitySteps = 4) => {
    let providers = []

    if (imageProvider === 'clipdrop') {
        providers = ['clipdrop']
    } else if (imageProvider === 'huggingface') {
        providers = ['huggingface']
    } else if (imageProvider === 'cloudflare') {
        providers = ['cloudflare']
    } else if (imageProvider === 'auto') {
        providers = ['clipdrop', 'huggingface', 'cloudflare']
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

            if (provider === 'cloudflare') {
                return await generateWithCloudflare(prompt, qualitySteps)
            }
        } catch (error) {
            console.error(
                `${provider} image generation failed:`,
                error.response?.data || error.message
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
    const basePrompt = typeof req.body.prompt === 'string'
        ? req.body.prompt.trim()
        : ''
    const exactText = typeof req.body.exactText === 'string' ? req.body.exactText.trim() : ''
    const prompt = [basePrompt, exactText ? `IMPORTANT EXACT TEXT TO RENDER: The image must visibly include this wording exactly as written, with identical spelling, capitalization and spacing: "${exactText}". Treat this as required legible typography, not a suggestion. Do not substitute, paraphrase, omit or invent any letters. Place it prominently in the design.` : ''].filter(Boolean).join('\n\n')

    if (!userId || !basePrompt) {
        return res.status(400).json({
            success: false,
            message: 'A valid prompt is required.',
        })
    }

    if (basePrompt.length > MAX_PROMPT_LENGTH || exactText.length > 160 || prompt.length > MAX_PROMPT_LENGTH + 500) {
        return res.status(400).json({
            success: false,
            message: `Prompt must be ${MAX_PROMPT_LENGTH} characters or fewer.`,
        })
    }

    const hasClipdrop = Boolean(process.env.CLIPDROP_API)
    const hasHuggingFace = Boolean(hfClient)
    const hasCloudflare = Boolean(
        process.env.CLOUDFLARE_ACCOUNT_ID &&
        process.env.CLOUDFLARE_API_TOKEN
    )

    const hasProvider = imageProvider === 'auto'
        ? hasClipdrop || hasHuggingFace || hasCloudflare
        : imageProvider === 'clipdrop'
            ? hasClipdrop
            : imageProvider === 'huggingface'
                ? hasHuggingFace
                : imageProvider === 'cloudflare'
                    ? hasCloudflare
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
        const requestedSteps = Number(req.body.qualitySteps)
        const qualitySteps = [2, 4, 8].includes(requestedSteps) ? requestedSteps : 4
        const referenceImage = typeof req.body.referenceImage === 'string' ? req.body.referenceImage : ''
        const referencePrompt = referenceImage
            ? `Use image 0 as the primary reference for the subject's identity, face, hair and distinctive appearance. Keep the same person recognizable and do not replace them with a different person. Change only the scene, pose, clothing and artistic direction requested here: ${prompt}. Preserve natural facial proportions and realistic photographic detail.`
            : prompt
        const generated = referenceImage
            ? await generateWithCloudflareReference(referencePrompt, referenceImage)
            : await generateUsingProviders(prompt, qualitySteps)

        // Keep a private per-user history record for the admin console.
        // If history persistence fails, do not discard a successfully generated image.
        try {
            await imageHistoryModel.create({
                userId,
                prompt,
                provider: generated.provider,
                imageData: generated.resultImage,
            })
        } catch (historyError) {
            console.error('Image history persistence failed:', historyError.message)
        }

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


// Return only the signed-in user's saved generations. Image bytes are fetched separately.
export const listMyImageHistory = async (req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(40, Math.max(1, Number(req.query.limit) || 24));
        const [images, total] = await Promise.all([
            imageHistoryModel.find({ userId: req.userId, deletedAt: null })
                .select("prompt provider createdAt isFavorite")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            imageHistoryModel.countDocuments({ userId: req.userId, deletedAt: null })
        ]);
        return res.json({
            success: true,
            images,
            pagination: { page, limit, total, pages: Math.ceil(total / limit) }
        });
    } catch (error) {
        console.error("User image history error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to load your image history." });
    }
};

export const getMyHistoryImage = async (req, res) => {
    try {
        const image = await imageHistoryModel.findOne({
            _id: req.params.imageId,
            userId: req.userId,
            deletedAt: null
        }).select("imageData prompt provider createdAt").lean();
        if (!image) return res.status(404).json({ success: false, message: "Saved image not found." });
        return res.json({ success: true, image });
    } catch (error) {
        console.error("User saved image error:", error.message);
        return res.status(400).json({ success: false, message: "Unable to retrieve this saved image." });
    }
};


// Stream a saved image as binary so gallery cards can use real thumbnails.
export const getMyHistoryImageFile = async (req, res) => {
    try {
        const image = await imageHistoryModel.findOne({
            _id: req.params.imageId,
            userId: req.userId
        }).select("imageData").lean();
        if (!image?.imageData) return res.status(404).json({ success: false, message: "Saved image not found." });
        const match = image.imageData.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
        if (!match) return res.status(422).json({ success: false, message: "Saved image format is invalid." });
        const buffer = Buffer.from(match[2], "base64");
        res.set("Content-Type", match[1]);
        res.set("Content-Length", String(buffer.length));
        res.set("Cache-Control", "private, max-age=300");
        return res.send(buffer);
    } catch (error) {
        console.error("User image thumbnail error:", error.message);
        return res.status(400).json({ success: false, message: "Unable to load this image." });
    }
};

export const toggleMyHistoryFavorite = async (req, res) => {
    try {
        const image = await imageHistoryModel.findOne({ _id: req.params.imageId, userId: req.userId });
        if (!image) return res.status(404).json({ success: false, message: "Saved image not found." });
        image.isFavorite = !image.isFavorite;
        await image.save();
        return res.json({ success: true, isFavorite: image.isFavorite });
    } catch (error) {
        console.error("Favorite update error:", error.message);
        return res.status(400).json({ success: false, message: "Unable to update favorite." });
    }
};


// Use the configured Cloudflare Workers AI account to turn a rough idea into a
// detailed image-generation prompt. No image-generation credits are consumed.
export const enhanceImagePrompt = async (req, res) => {
    const prompt = typeof req.body.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt) return res.status(400).json({ success: false, message: 'Enter a prompt to enhance.' });
    if (prompt.length > MAX_PROMPT_LENGTH) return res.status(400).json({ success: false, message: 'Prompt must be 1000 characters or fewer.' });
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;
    if (!accountId || !apiToken) return res.status(503).json({ success: false, message: 'AI prompt enhancement is not configured on the server.' });
    try {
        const model = process.env.CLOUDFLARE_TEXT_MODEL || '@cf/meta/llama-3.1-8b-instruct';
        const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;
        const response = await axios.post(endpoint, {
            messages: [
                { role: 'system', content: `You are an expert text-to-image prompt engineer. Rewrite the idea as a precise production-ready image prompt. Preserve every named person, proper noun, date, number and requested phrase exactly; never replace, misspell, omit or invent them. SUBJECT IDENTITY IS CRITICAL: when the user names a real person or a specific character, keep that exact subject as the central subject; do not substitute a generic lookalike, alter the person's apparent age, gender, ethnicity, facial structure or defining appearance, or merge them with another person. Unless the user explicitly requests an illustration, painting, anime or other stylization, specify a natural photorealistic, lifelike portrait with realistic skin texture, natural facial proportions, authentic photographic lighting and a recognizable likeness of the named subject. Do not invent unsupported facial details. If exact text is supplied separately, include it verbatim in double quotes and instruct the image model to render those exact characters clearly and legibly. Preserve the requested design concept and add useful composition, color, lighting and material details. Do not add commentary or headings. Return only the improved prompt, at most 1000 characters.` },
                { role: 'user', content: `Image idea: ${prompt}\n\nExact wording that must be preserved: ${typeof req.body.exactText === 'string' ? req.body.exactText.trim() : '(none provided)'}` }
            ],
            max_tokens: 350
        }, { headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' }, timeout: 30000 });
        const enhanced = response.data?.result?.response?.trim();
        if (!response.data?.success || !enhanced) throw new Error(response.data?.errors?.[0]?.message || 'The AI returned an empty prompt.');
        return res.json({ success: true, prompt: enhanced.slice(0, MAX_PROMPT_LENGTH) });
    } catch (error) {
        console.error('Prompt enhancement error:', error.message);
        return res.status(502).json({ success: false, message: 'AI prompt enhancement is temporarily unavailable.' });
    }
};

export const getMyCollections = async (req, res) => {
    try {
        const UserCollections = (await import('../models/userCollectionsModel.js')).default;
        const record = await UserCollections.findOne({ userId: req.userId }).lean();
        return res.json({ success: true, collections: record?.collections || {} });
    } catch (error) {
        console.error('Collection retrieval error:', error.message);
        return res.status(500).json({ success: false, message: 'Unable to load your collections.' });
    }
};

export const saveMyCollections = async (req, res) => {
    try {
        const collections = req.body.collections;
        if (!collections || typeof collections !== 'object' || Array.isArray(collections)) {
            return res.status(400).json({ success: false, message: 'A valid collections object is required.' });
        }
        const entries = Object.entries(collections);
        if (entries.length > 500 || entries.some(([id, name]) => !/^[a-f\d]{24}$/i.test(id) || typeof name !== 'string' || (name.length < 1 || name.length > 40 || name.trim() !== name || /[<>]/.test(name)))) {
            return res.status(400).json({ success: false, message: 'Collection data is invalid.' });
        }
        const UserCollections = (await import('../models/userCollectionsModel.js')).default;
        await UserCollections.findOneAndUpdate(
            { userId: req.userId },
            { $set: { collections } },
            { upsert: true, new: true, runValidators: true }
        );
        return res.json({ success: true, collections });
    } catch (error) {
        console.error('Collection save error:', error.message);
        return res.status(500).json({ success: false, message: 'Unable to save your collections.' });
    }
};


// Move a user's image into the recoverable trash instead of deleting its bytes.
export const trashMyHistoryImage = async (req, res) => {
    try {
        const image = await imageHistoryModel.findOneAndUpdate(
            { _id: req.params.imageId, userId: req.userId, deletedAt: null },
            { $set: { deletedAt: new Date() } },
            { new: true }
        ).select("_id");
        if (!image) return res.status(404).json({ success: false, message: "Image not found in your active gallery." });
        return res.json({ success: true, message: "Image moved to trash." });
    } catch (error) {
        console.error("Image trash error:", error.message);
        return res.status(400).json({ success: false, message: "Unable to move image to trash." });
    }
};

export const listMyTrash = async (req, res) => {
    try {
        const images = await imageHistoryModel.find({ userId: req.userId, deletedAt: { $ne: null } })
            .select("prompt provider createdAt deletedAt")
            .sort({ deletedAt: -1 }).limit(100).lean();
        return res.json({ success: true, images });
    } catch (error) {
        console.error("Trash retrieval error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to load trash." });
    }
};

export const restoreMyHistoryImage = async (req, res) => {
    try {
        const image = await imageHistoryModel.findOneAndUpdate(
            { _id: req.params.imageId, userId: req.userId, deletedAt: { $ne: null } },
            { $set: { deletedAt: null } }, { new: true }
        ).select("_id");
        if (!image) return res.status(404).json({ success: false, message: "Image not found in trash." });
        return res.json({ success: true, message: "Image restored to your gallery." });
    } catch (error) {
        console.error("Image restore error:", error.message);
        return res.status(400).json({ success: false, message: "Unable to restore image." });
    }
};

export const getMyWorkspaceStats = async (req, res) => {
    try {
        const [total, favorites, trashed, recent] = await Promise.all([
            imageHistoryModel.countDocuments({ userId: req.userId, deletedAt: null }),
            imageHistoryModel.countDocuments({ userId: req.userId, deletedAt: null, isFavorite: true }),
            imageHistoryModel.countDocuments({ userId: req.userId, deletedAt: { $ne: null } }),
            imageHistoryModel.countDocuments({ userId: req.userId, deletedAt: null, createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } })
        ]);
        return res.json({ success: true, stats: { total, favorites, trashed, last7Days: recent } });
    } catch (error) {
        console.error("Workspace stats error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to load workspace statistics." });
    }
};
