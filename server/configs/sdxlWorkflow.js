// ComfyUI API-format workflow for the official RunPod SDXL worker.
// The SDXL worker image must include sd_xl_base_1.0.safetensors.
export const buildSdxlWorkflow = (prompt) => ({
    "1": {
        "inputs": {
            "ckpt_name": process.env.SDXL_CHECKPOINT || "sd_xl_base_1.0.safetensors"
        },
        "class_type": "CheckpointLoaderSimple"
    },
    "2": {
        "inputs": {
            "text": prompt,
            "clip": ["1", 1]
        },
        "class_type": "CLIPTextEncode"
    },
    "3": {
        "inputs": {
            "text": "low quality, blurry, distorted, deformed, watermark, text, logo",
            "clip": ["1", 1]
        },
        "class_type": "CLIPTextEncode"
    },
    "4": {
        "inputs": {
            "width": Number(process.env.SDXL_IMAGE_WIDTH || 1024),
            "height": Number(process.env.SDXL_IMAGE_HEIGHT || 1024),
            "batch_size": 1
        },
        "class_type": "EmptyLatentImage"
    },
    "5": {
        "inputs": {
            "seed": Math.floor(Math.random() * 2147483647),
            "steps": Number(process.env.SDXL_STEPS || 25),
            "cfg": Number(process.env.SDXL_CFG || 7),
            "sampler_name": "euler",
            "scheduler": "normal",
            "denoise": 1,
            "model": ["1", 0],
            "positive": ["2", 0],
            "negative": ["3", 0],
            "latent_image": ["4", 0]
        },
        "class_type": "KSampler"
    },
    "6": {
        "inputs": {
            "samples": ["5", 0],
            "vae": ["1", 2]
        },
        "class_type": "VAEDecode"
    },
    "7": {
        "inputs": {
            "filename_prefix": "SentroxAI"
        },
        "class_type": "SaveImage"
    },
    "8": {
        "inputs": {
            "images": ["6", 0]
        },
        "class_type": "PreviewImage"
    }
});
