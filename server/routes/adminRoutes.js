import express from "express";
import authUser from "../middlewares/auth.js";
import adminOnly from "../middlewares/admin.js";
import {
    listUsers, updateUser, listAllTransactions, listImageHistory,
    getAnalytics, listAuditLogs, getAdminImage
} from "../controllers/adminController.js";

const router = express.Router();
router.use(authUser, adminOnly);
router.get("/users", listUsers);
router.patch("/users/:userId", updateUser);
router.get("/transactions", listAllTransactions);
router.get("/images", listImageHistory);
router.get("/images/:imageId", getAdminImage);
router.get("/analytics", getAnalytics);
router.get("/security/activity", listAuditLogs);
export default router;
