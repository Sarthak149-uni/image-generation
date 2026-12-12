# SentroxAI — Cloudflare Workers AI setup

SentroxAI uses Cloudflare Workers AI with the hosted FLUX.1 Schnell text-to-image model. No RunPod GPU, Clipdrop API key, or Hugging Face inference token is required.

## 1. Create Cloudflare credentials

1. Sign in to the Cloudflare dashboard.
2. Open Workers AI and select **Use REST API**.
3. Create a dedicated API token with Workers AI Read and Edit permissions scoped to the intended account.
4. Copy the Account ID and API token. Keep the token private.

Official guide: https://developers.cloudflare.com/workers-ai/get-started/rest-api/

## 2. Configure the Render backend

In the SentroxAI Render web service, open **Environment** and add:

- `IMAGE_PROVIDER=cloudflare`
- `CLOUDFLARE_ACCOUNT_ID` = your Cloudflare Account ID
- `CLOUDFLARE_API_TOKEN` = your Workers AI API token
- `CLOUDFLARE_MODEL=@cf/black-forest-labs/flux-1-schnell`
- `CLOUDFLARE_TIMEOUT_MS=180000`

Keep the existing MongoDB, JWT, CLIENT_URL, ADMIN_EMAIL and CURRENCY values. Never put the Cloudflare token in the frontend or commit it to GitHub.

## 3. Model and API behavior

The backend calls:

`POST https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/ai/run/@cf/black-forest-labs/flux-1-schnell`

with a JSON body containing the prompt and 4 inference steps. The model returns image data as base64; the backend converts it to a JPEG data URI for the existing frontend.

The controller reserves one user credit atomically before inference and refunds it if the provider request fails. The existing user model's default balance of 50 credits and UPI payment/admin verification flow are not changed.

## 4. Free usage and budget

Cloudflare Workers AI currently includes 10,000 Neurons per day on the Free plan. Usage is measured in Neurons, not a guaranteed fixed number of images. When the free daily allowance is exceeded on the Free plan, further inference requests fail until the daily reset or plan change. Monitor usage in the Cloudflare dashboard.

Pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/
Model details: https://developers.cloudflare.com/workers-ai/models/flux-1-schnell/

Do not enable paid overages or upgrade billing if your requirement is strictly zero spend.

## 5. Test before production

1. Confirm the Render service starts successfully.
2. Confirm the health endpoint responds: `/health`.
3. Sign in to SentroxAI and generate one simple image prompt.
4. Confirm the response contains `success: true`, `provider: cloudflare-flux-1-schnell`, and `resultImage`.
5. Confirm the user's balance decreases by exactly one credit.
6. In a staging environment only, test a failed inference and verify that the reserved credit is refunded.

The API token must remain private. If it is exposed, revoke it and create a replacement.
