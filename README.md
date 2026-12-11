# SentroxAI — AI Image Generation Platform

**SentroxAI** is a full-stack AI image-generation platform that transforms text prompts into images. It includes a React frontend, Express API, MongoDB-backed accounts and credits, and payment-plan workflows. The project includes a React frontend, an Express API, MongoDB-backed user and transaction models, credit tracking, and payment-plan workflows.

## Project Structure

```
SentroxAI/
├── client/
│   └── src/
│       ├── assets/
│       ├── components/
│       ├── context/
│       └── pages/
│           ├── Home.jsx
│           ├── Result.jsx
│           ├── BuyCredit.jsx
│           └── Verify.jsx
├── server/
│   ├── configs/
│   ├── controllers/
│   │   ├── UserController.js
│   │   └── imageController.js
│   ├── middlewares/
│   ├── models/
│   ├── routes/
│   └── server.js
└── additional data/
    └── project presentation, report, research and interface reference files
```

## Features Present in the Codebase

- Text prompt submission from the web client.
- Image generation request handled by the Express backend.
- Integration with the Clipdrop text-to-image endpoint.
- Generated image response returned as a Base64 data URL.
- User registration and login endpoints with password hashing.
- JWT-based user token generation.
- User credit balance retrieval and deduction after a successful generation response.
- Credit plan and transaction handling.
- Razorpay order creation and payment verification.
- Stripe checkout/payment flow code.
- React pages for the home experience, generated result, credit purchase and verification.
- Animated UI elements using Framer Motion and notifications using React Toastify.

Payment providers and the external image-generation service require valid credentials and successful end-to-end testing. Feature availability may depend on provider access and account configuration.

## Technology Stack

| Area | Technologies |
|---|---|
| Frontend | React 18, Vite, React Router |
| Styling / interaction | Tailwind CSS, Framer Motion |
| HTTP / notifications | Axios, React Toastify |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Token, bcrypt |
| Image generation | Clipdrop Text-to-Image API |
| Payments | Razorpay, Stripe |

## Prerequisites

- Node.js and npm
- MongoDB database
- Clipdrop API key
- Razorpay credentials if using Razorpay checkout
- Stripe secret key if using Stripe checkout

## Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/Sarthak149-uni/image-generation.git
cd image-generation
```

### 2. Install frontend dependencies

```bash
cd client
npm install
```

### 3. Install backend dependencies

Open a second terminal:

```bash
cd image-generation/server
npm install
```

### 4. Configure backend environment variables

Create `server/.env` locally. Use the variable names referenced in the server code and configuration:

```env
PORT=4000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
CLIPDROP_API=your_clipdrop_api_key
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
CURRENCY=INR
STRIPE_SECRET_KEY=your_stripe_secret_key
```

Check `server/configs/mongodb.js` and the payment controller for the exact database and payment configuration names used by your current branch. Add any frontend public configuration (such as the backend base URL and Razorpay public key) to the client environment using the variable names referenced in the client source.

**Security:** Never commit real API keys, payment secrets, JWT secrets, database credentials or populated `.env` files. If a real credential has ever been committed to a public repository, revoke/rotate it with the provider; deleting the file in a later commit does not remove it from Git history.

### 5. Configure frontend environment variables

Create `client/.env` locally from `client/.env.example`:

```env
VITE_BACKEND_URL=http://localhost:4000
VITE_RAZORPAY_KEY_ID=your_razorpay_key_id
```

For a deployed frontend, set `VITE_BACKEND_URL` to the deployed backend base URL and set the public Razorpay key ID in the frontend hosting provider. These `VITE_*` values are included in the browser bundle, so never put private API keys or payment secrets in them.

### 6. Start the backend

From the `server` directory:

```bash
npm run server
```

The Express API defaults to port `4000`.

### 7. Start the frontend

From the `client` directory:

```bash
npm run dev
```

Vite normally serves the frontend at `http://localhost:5173`.

## API Route Prefixes

The Express application mounts:

| Prefix | Purpose |
|---|---|
| `/api/user` | User and account-related operations |
| `/api/image` | Image generation operations |

The root endpoint (`/`) returns an API availability message.

## Important Notes

- The image-generation endpoint sends the prompt to Clipdrop and expects the `CLIPDROP_API` key on the server.
- A credit is deducted after the image-generation request succeeds.
- Payment integrations require provider credentials and should be tested in sandbox/test mode before real transactions.
- Configure CORS and frontend backend URLs for your own local or deployed environment.
- The repository contains an `additional data` folder with project materials and reference assets.

## Author

**Sarthak Uniyal**

- GitHub: [Sarthak149-uni](https://github.com/Sarthak149-uni)

## Repository

[https://github.com/Sarthak149-uni/image-generation](https://github.com/Sarthak149-uni/image-generation)
