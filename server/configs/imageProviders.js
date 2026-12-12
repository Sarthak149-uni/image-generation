import axios from 'axios';
import FormData from 'form-data';
import { buildSdxlWorkflow } from './sdxlWorkflow.js';

const RUNPOD_TIMEOUT_MS = Number(process.env.RUNPOD_TIMEOUT_MS || 180000);
const CLIPDROP_URL = 'https://clipdrop-api.co/text-to-image/v1';

const toDataUri = (mimeType, data) => {
    if (!mimeType || !mimeType.startsWith('image/')) {
        throw new Error('Image provider returned an unsupported content type.');
    }
    return `data:${mimeType};base64,${Buffer.from(data).toString('base64')}`;
};

const generateWithRunpod = async (prompt) => {
    const apiKey = process.env.RUNPOD_API_KEY;
    const endpointId = process.env.RUNPOD_ENDPOINT_ID;

    if (!apiKey || !endpointId) {
        throw new Error('RunPod API key or endpoint ID is not configured.');
    }

    const baseUrl = `https://api.runpod.ai/v2/${endpointId}`;
    const response = await axios.post(
        `${baseUrl}/runsync?wait=180000`,
        { input: { workflow: buildSdxlWorkflow(prompt) } },
        {
            headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            timeout: RUNPOD_TIMEOUT_MS,
            maxContentLength: 20 * 1024 * 1024,
            maxBodyLength: 2 * 1024 * 1024
        }
    );

    let job = response.data;

    // RunPod can return a job ID before a long-running sync job is complete.
    if (job?.id && ['IN_QUEUE', 'IN_PROGRESS'].includes(job.status)) {
        const deadline = Date.now() + RUNPOD_TIMEOUT_MS;
        while (Date.now() < deadline) {
            await new Promise(resolve => setTimeout(resolve, 3000));
            const statusResponse = await axios.get(
                `${baseUrl}/status/${job.id}`,
                {
                    headers: { Authorization: `Bearer ${apiKey}` },
                    timeout: 15000
                }
            );
            job = statusResponse.data;
            if (!['IN_QUEUE', 'IN_PROGRESS'].includes(job?.status)) break;
        }
    }

    if (job?.status !== 'COMPLETED') {
        const detail = Array.isArray(job?.output?.errors)
            ? job.output.errors.join('; ')
            : job?.error || job?.status || 'Unknown RunPod error';
        throw new Error(`RunPod job did not complete: ${detail}`);
    }

    const image = job?.output?.images?.[0];
    if (!image?.data || !image?.type) {
        throw new Error('RunPod completed without returning an image.');
    }

    if (image.type === 's3_url') {
        return { resultImage: image.data, provider: 'runpod-sdxl' };
    }

    if (image.type !== 'base64') {
        throw new Error(`Unsupported RunPod image type: ${image.type}`);
    }

    return {
        resultImage: `data:image/png;base64,${image.data}`,
        provider: 'runpod-sdxl'
    };
};

const generateWithClipdrop = async (prompt) => {
    const apiKey = process.env.CLIPDROP_API;
    if (!apiKey) throw new Error('Clipdrop API key is not configured.');

    const formData = new FormData();
    formData.append('prompt', prompt);

    const response = await axios.post(CLIPDROP_URL, formData, {
        headers: {
            ...formData.getHeaders(),
            'x-api-key': apiKey
        },
        responseType: 'arraybuffer',
        timeout: 60000,
        maxContentLength: 15 * 1024 * 1024,
        maxBodyLength: 2 * 1024 * 1024
    });

    const contentType = response.headers['content-type'] || '';
    return {
        resultImage: toDataUri(contentType, response.data),
        provider: 'clipdrop'
    };
};

const PROVIDERS = {
    runpod: {
        configured: () => Boolean(process.env.RUNPOD_API_KEY && process.env.RUNPOD_ENDPOINT_ID),
        generate: generateWithRunpod
    },
    clipdrop: {
        configured: () => Boolean(process.env.CLIPDROP_API),
        generate: generateWithClipdrop
    }
};

export const getConfiguredImageProviders = () => {
    const selected = (process.env.IMAGE_PROVIDER || 'auto').toLowerCase();

    if (selected === 'auto') {
        return ['runpod', 'clipdrop'].filter(name => PROVIDERS[name].configured());
    }

    if (!PROVIDERS[selected]) {
        throw new Error('IMAGE_PROVIDER must be auto, runpod, or clipdrop.');
    }

    return PROVIDERS[selected].configured() ? [selected] : [];
};

export const generateUsingProviders = async (prompt) => {
    const providerNames = getConfiguredImageProviders();
    if (!providerNames.length) {
        throw new Error('No configured image-generation provider is available.');
    }

    const errors = [];
    for (const name of providerNames) {
        try {
            return await PROVIDERS[name].generate(prompt);
        } catch (error) {
            console.error(`${name} image generation failed:`, error.message);
            errors.push(`${name}: ${error.message}`);
        }
    }

    throw new Error(`All configured image providers failed: ${errors.join(' | ')}`);
};
