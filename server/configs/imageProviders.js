import axios from 'axios';

const MODEL_ID = process.env.CLOUDFLARE_MODEL ||
    '@cf/black-forest-labs/flux-1-schnell';

const TIMEOUT_MS = Number(process.env.CLOUDFLARE_TIMEOUT_MS || 180000);
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;

export const getConfiguredImageProviders = () => {
    const selected = (process.env.IMAGE_PROVIDER || 'cloudflare').toLowerCase();

    if (selected !== 'cloudflare') {
        throw new Error('IMAGE_PROVIDER must be cloudflare. Paid providers are disabled.');
    }

    if (!process.env.CLOUDFLARE_ACCOUNT_ID || !process.env.CLOUDFLARE_API_TOKEN) {
        return [];
    }

    return ['cloudflare'];
};

const generateWithCloudflare = async (prompt) => {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;

    if (!accountId || !apiToken) {
        throw new Error('Cloudflare Workers AI credentials are not configured.');
    }

    const url =
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODEL_ID}`;

    const response = await axios.post(
        url,
        {
            prompt,
            // FLUX.1 Schnell supports up to 8 steps; 4 is its default.
            steps: 4
        },
        {
            headers: {
                Authorization: `Bearer ${apiToken}`,
                'Content-Type': 'application/json'
            },
            timeout: TIMEOUT_MS,
            maxContentLength: MAX_IMAGE_BYTES,
            maxBodyLength: 64 * 1024
        }
    );

    const payload = response.data;
    if (payload?.success === false) {
        const details = Array.isArray(payload.errors)
            ? payload.errors.map(item => item.message).filter(Boolean).join('; ')
            : 'Cloudflare rejected the inference request.';
        throw new Error(details || 'Cloudflare image generation failed.');
    }

    const imageBase64 = payload?.result?.image || payload?.image;
    if (typeof imageBase64 !== 'string' || !imageBase64.length) {
        throw new Error('Cloudflare returned no image data.');
    }

    // Reject malformed or unexpectedly large image payloads before returning it.
    const normalizedBase64 = imageBase64.replace(/^data:image\/[^;]+;base64,/, '');
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(normalizedBase64) ||
        normalizedBase64.length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3)) {
        throw new Error('Cloudflare returned invalid or oversized image data.');
    }

    return {
        resultImage: `data:image/jpeg;base64,${normalizedBase64}`,
        provider: 'cloudflare-flux-1-schnell'
    };
};

export const generateUsingProviders = async (prompt) => {
    const providers = getConfiguredImageProviders();

    if (!providers.length) {
        throw new Error(
            'Cloudflare Workers AI is not configured. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.'
        );
    }

    return generateWithCloudflare(prompt);
};
