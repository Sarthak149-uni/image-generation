import mongoose from "mongoose";
import userModel from "../models/userModel.js";
import transactionModel from "../models/transactionModel.js";
import imageHistoryModel from "../models/imageHistoryModel.js";
import adminAuditModel from "../models/adminAuditModel.js";

const audit = (req, action, targetType = "system", targetId = "", details = "") =>
    adminAuditModel.create({
        adminEmail: req.adminEmail,
        action, targetType, targetId, details,
        ipAddress: req.ip
    });

export const listUsers = async (req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
        const search = String(req.query.search || "").trim().slice(0, 100);
        const filter = search ? {
            $or: [
                { name: { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } }
            ]
        } : {};
        const [users, total] = await Promise.all([
            userModel.find(filter).select("name email creditBalance isActive createdAt")
                .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            userModel.countDocuments(filter)
        ]);
        res.json({ success: true, users, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
    } catch (error) {
        console.error("Admin users error:", error);
        res.status(500).json({ success: false, message: "Unable to load users." });
    }
};

export const updateUser = async (req, res) => {
    try {
        const { action, credits } = req.body || {};
        const targetId = req.params.userId;
        if (!mongoose.isValidObjectId(targetId)) return res.status(400).json({ success: false, message: "Invalid user ID." });
        if (String(targetId) === String(req.userId) && ["SUSPEND", "DEACTIVATE"].includes(action)) {
            return res.status(400).json({ success: false, message: "You cannot suspend your own admin account." });
        }

        let update;
        if (action === "ADD_CREDITS") {
            const amount = Number(credits);
            if (!Number.isInteger(amount) || amount < 1 || amount > 100000) return res.status(400).json({ success: false, message: "Enter a credit amount from 1 to 100000." });
            update = { $inc: { creditBalance: amount } };
        } else if (action === "SET_CREDITS") {
            const amount = Number(credits);
            if (!Number.isInteger(amount) || amount < 0 || amount > 1000000) return res.status(400).json({ success: false, message: "Enter a valid credit balance." });
            update = { $set: { creditBalance: amount } };
        } else if (action === "SUSPEND") update = { $set: { isActive: false } };
        else if (action === "ACTIVATE") update = { $set: { isActive: true } };
        else return res.status(400).json({ success: false, message: "Unsupported user action." });

        const user = await userModel.findByIdAndUpdate(targetId, update, { new: true })
            .select("name email creditBalance isActive");
        if (!user) return res.status(404).json({ success: false, message: "User not found." });
        await audit(req, action, "user", targetId, action.includes("CREDITS") ? `Credits: ${credits}` : user.email);
        res.json({ success: true, message: "User updated successfully.", user });
    } catch (error) {
        console.error("Admin user update error:", error);
        res.status(500).json({ success: false, message: "Unable to update user." });
    }
};

export const listAllTransactions = async (req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
        const status = ["PENDING", "APPROVED", "REJECTED", "COMPLETED"].includes(req.query.status) ? req.query.status : null;
        const filter = { ...(status ? { status } : {}) };
        const [transactions, total] = await Promise.all([
            transactionModel.find(filter).populate("userId", "name email")
                .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            transactionModel.countDocuments(filter)
        ]);
        res.json({ success: true, transactions, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
    } catch (error) {
        console.error("Admin transactions error:", error);
        res.status(500).json({ success: false, message: "Unable to load payment records." });
    }
};

export const listImageHistory = async (req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
        const [images, total] = await Promise.all([
            imageHistoryModel.find().populate("userId", "name email")
                .select("-imageData").sort({ createdAt: -1 })
                .skip((page - 1) * limit).limit(limit).lean(),
            imageHistoryModel.countDocuments()
        ]);
        res.json({ success: true, images, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
    } catch (error) {
        console.error("Admin image history error:", error);
        res.status(500).json({ success: false, message: "Unable to load image history." });
    }
};

export const getAnalytics = async (req, res) => {
    try {
        const since = new Date();
        since.setDate(since.getDate() - 29);
        const [users, images, payments, revenue, dailyUsers, dailyImages, dailyRevenue, credits] = await Promise.all([
            userModel.countDocuments(),
            imageHistoryModel.countDocuments(),
            transactionModel.countDocuments(),
            transactionModel.aggregate([{ $match: { status: "APPROVED" } }, { $group: { _id: null, total: { $sum: "$amount" }, credits: { $sum: "$credits" } } }]),
            userModel.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
            imageHistoryModel.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
            transactionModel.aggregate([{ $match: { status: "APPROVED", createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, amount: { $sum: "$amount" } } }, { $sort: { _id: 1 } }]),
            userModel.aggregate([{ $group: { _id: null, total: { $sum: "$creditBalance" } } }])
        ]);
        res.json({
            success: true,
            analytics: {
                totalUsers: users, totalImages: images, totalPayments: payments,
                approvedRevenue: revenue[0]?.total || 0,
                creditsSold: revenue[0]?.credits || 0,
                creditsInCirculation: credits[0]?.total || 0,
                dailyUsers, dailyImages, dailyRevenue
            }
        });
    } catch (error) {
        console.error("Admin analytics error:", error);
        res.status(500).json({ success: false, message: "Unable to load analytics." });
    }
};

export const listAuditLogs = async (req, res) => {
    try {
        const logs = await adminAuditModel.find().sort({ createdAt: -1 }).limit(100).lean();
        res.json({ success: true, logs });
    } catch (error) {
        res.status(500).json({ success: false, message: "Unable to load security activity." });
    }
};

export const getAdminImage = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.imageId)) return res.status(400).json({ success: false, message: "Invalid image ID." });
        const image = await imageHistoryModel.findById(req.params.imageId).select("imageData prompt");
        if (!image) return res.status(404).json({ success: false, message: "Image not found." });
        res.json({ success: true, image });
    } catch (error) {
        res.status(500).json({ success: false, message: "Unable to retrieve image." });
    }
};
