import userModel from '../models/userModel.js';
import {
    getConfiguredImageProviders,
    generateUsingProviders
} from '../configs/imageProviders.js';

const MAX_PROMPT_LENGTH = 1000;

// Main image-generation controller
export const generateImage = async (req, res) => {
    const userId = req.body.userId;
    const prompt = typeof req.body.prompt === 'string'
        ? req.body.prompt.trim()
        : '';

    if (!userId || !prompt) {
        return res.status(400).json({
            success: false,
            message: 'A valid prompt is required.'
        });
    }

    if (prompt.length > MAX_PROMPT_LENGTH) {
        return res.status(400).json({
            success: false,
            message: `Prompt must be ${MAX_PROMPT_LENGTH} characters or fewer.`
        });
    }

    let configuredProviders;
    try {
        configuredProviders = getConfiguredImageProviders();
    } catch (error) {
        console.error('Image provider configuration error:', error.message);
        return res.status(500).json({
            success: false,
            message: 'Image-generation provider configuration is invalid.'
        });
    }

    if (!configuredProviders.length) {
        return res.status(503).json({
            success: false,
            message: 'No image-generation provider is configured. Configure RunPod or Clipdrop.'
        });
    }

    let reservedUser;

    try {
        // Reserve one credit atomically before starting a paid GPU/API request.
        reservedUser = await userModel.findOneAndUpdate(
            { _id: userId, creditBalance: { $gt: 0 } },
            { $inc: { creditBalance: -1 } },
            { new: true }
        );

        if (!reservedUser) {
            const userExists = await userModel.exists({ _id: userId });

            if (!userExists) {
                return res.status(404).json({
                    success: false,
                    message: 'User account was not found.'
                });
            }

            const latestUser = await userModel.findById(userId)
                .select('creditBalance');

            return res.status(403).json({
                success: false,
                message: 'Insufficient credits.',
                creditBalance: latestUser?.creditBalance ?? 0
            });
        }

        const generated = await generateUsingProviders(prompt);

        return res.status(200).json({
            success: true,
            message: 'Image generated successfully.',
            resultImage: generated.resultImage,
            provider: generated.provider,
            creditBalance: reservedUser.creditBalance
        });
    } catch (error) {
        // Return the reserved credit if every configured provider fails.
        if (reservedUser) {
            try {
                await userModel.updateOne(
                    { _id: userId },
                    { $inc: { creditBalance: 1 } }
                );
            } catch (refundError) {
                console.error('Credit refund failed:', refundError.message);
            }
        }

        console.error('Image generation error:', error.message);

        return res.status(502).json({
            success: false,
            message: 'Image generation failed. Your reserved credit has been returned.'
        });
    }
};
