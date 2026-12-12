import express from "express";
import authUser from "../middlewares/auth.js";
import adminOnly from "../middlewares/admin.js";

import {
    createUpiRequest,
    getMyTransactions,
    getPendingUpiRequests,
    getAdminOverview,
    reviewUpiRequest
} from "../controllers/billingController.js";

const billingRouter = express.Router();

// Authenticated user routes
billingRouter.post("/upi-request", authUser, createUpiRequest);
billingRouter.get("/transactions", authUser, getMyTransactions);

// Admin-only routes
billingRouter.get(
    "/admin/overview",
    authUser,
    adminOnly,
    getAdminOverview
);

billingRouter.get(
    "/admin/upi-requests",
    authUser,
    adminOnly,
    getPendingUpiRequests
);

billingRouter.patch(
    "/admin/upi-requests/:transactionId",
    authUser,
    adminOnly,
    reviewUpiRequest
);

export default billingRouter;
