# SentroxAI — RunPod SDXL setup

This project uses RunPod Serverless + the official ComfyUI SDXL worker as the primary image provider, with Clipdrop as an optional paid fallback.

## 1. Create the RunPod endpoint

1. Create/sign in to a RunPod account and add a payment method/credits. Serverless GPU usage is metered; this is not a free GPU service.
2. Open **Serverless → Endpoints → New Endpoint**.
3. Create a Serverless template with:
   - Name: `sentroxai-comfyui-sdxl`
   - Container image: `runpod/worker-comfyui:5.11.0-sdxl`
   - Container disk: 15 GB (or the minimum RunPod accepts for this image)
   - Leave S3 settings unset so the worker returns image data as base64.
4. Create an endpoint using that template:
   - Endpoint name: `sentroxai-sdxl`
   - GPUs per worker: 1
   - Choose the lowest-cost available GPU with at least 8 GB VRAM. The initial 768×768, 20-step settings are chosen to reduce memory use and execution time; larger images or more steps can require more GPU time and memory; if it fails with CUDA out-of-memory, choose a larger VRAM GPU or reduce dimensions.
   - Active workers: 0
   - Max workers: 1 initially (budget guard)
   - Idle timeout: 5 seconds
   - Enable FlashBoot if offered
5. Wait until the endpoint is Ready. Copy the endpoint ID from its overview page.
6. In RunPod **User Settings → API Keys**, create an API key. Keep it private.

## 2. Configure the Render backend

In the Render web service for SentroxAI, add:

- `IMAGE_PROVIDER=auto`
- `RUNPOD_API_KEY` = your RunPod API key
- `RUNPOD_ENDPOINT_ID` = the endpoint ID copied above
- `RUNPOD_TIMEOUT_MS=180000`
- `SDXL_CHECKPOINT=sd_xl_base_1.0.safetensors`
- `SDXL_IMAGE_WIDTH=768`
- `SDXL_IMAGE_HEIGHT=768`
- `SDXL_STEPS=20`
- `SDXL_CFG=7`

For optional paid fallback only, add `CLIPDROP_API`. If it is blank, Clipdrop is disabled and only RunPod is used. Do not add RunPod keys to the client environment or commit them to GitHub.

## 3. Provider behavior

- `IMAGE_PROVIDER=auto`: RunPod SDXL first, then Clipdrop if configured and RunPod fails.
- `IMAGE_PROVIDER=runpod`: RunPod only.
- `IMAGE_PROVIDER=clipdrop`: Clipdrop only.
- Hugging Face Inference Provider is no longer called by this controller.

The existing atomic one-credit reservation and refund-on-failure logic remains in `imageController.js`. The existing user model's 50-credit default and UPI billing/admin verification files are not changed by this integration.

## 4. Test before production

1. Check the Render service logs for a successful start.
2. Generate one simple prompt, e.g. `a red ceramic mug on a wooden table, studio product photography`.
3. Confirm the API response contains `success: true`, `provider: runpod-sdxl`, and `resultImage`.
4. Confirm the user balance decreases by exactly one.
5. Temporarily set an invalid RunPod endpoint ID only in a staging environment, with Clipdrop configured, to test fallback. Confirm it uses Clipdrop and still deducts only one credit.
6. If both providers fail, confirm the reserved credit is refunded.

Do not repeatedly test generation while the endpoint is warming up: each submitted GPU job can incur charges.
