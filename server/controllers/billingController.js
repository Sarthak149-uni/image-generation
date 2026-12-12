import mongoose from "mongoose";
import userModel from "../models/userModel.js";
import transactionModel from "../models/transactionModel.js";
import adminAuditModel from "../models/adminAuditModel.js";

// Prices and credit quantities are authoritative on the server.
const PLANS = Object.freeze({
    Basic: { amount: 10, credits: 100 },
    Advanced: { amount: 50, credits: 500 },
    Business: { amount: 250, credits: 5000 }
});

export const createUpiRequest = async (req, res) => {
    try {
        const { planId, utr } = req.body || {};
        const plan = PLANS[planId];

        if (!plan) {
            return res.status(400).json({
                success: false,
                message: "Invalid credit plan."
            });
        }

        const cleanUtr = String(utr || "").trim().toUpperCase();
        if (!/^[A-Z0-9]{8,20}$/.test(cleanUtr)) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid UPI transaction reference."
            });
        }

        const user = await userModel.findById(req.userId).select("_id");
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const transaction = await transactionModel.create({
            userId: user._id,
            plan: planId,
            amount: plan.amount,
            credits: plan.credits,
            method: "UPI",
            status: "PENDING",
            utr: cleanUtr
        });

        return res.status(201).json({
            success: true,
            message: "UPI request submitted. Credits will be added after admin verification.",
            transactionId: transaction._id
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This UPI transaction reference has already been submitted."
            });
        }

        console.error("UPI submission error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to submit UPI request."
        });
    }
};

export const getMyTransactions = async (req, res) => {
    try {
        const transactions = await transactionModel
            .find({ userId: req.userId, method: "UPI" })
            .sort({ createdAt: -1 })
            .limit(50)
            .select("-__v");

        return res.json({ success: true, transactions });
    } catch (error) {
        console.error("Transaction history error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to fetch transaction history."
        });
    }
};


export const getAdminOverview = async (req, res) => {
    try {
        const [
            totalUsers,
            pendingPayments,
            approvedPayments,
            rejectedPayments,
            creditTotals,
            approvedTotals
        ] = await Promise.all([
            userModel.countDocuments(),
            transactionModel.countDocuments({ method: "UPI", status: "PENDING" }),
            transactionModel.countDocuments({ method: "UPI", status: "APPROVED" }),
            transactionModel.countDocuments({ method: "UPI", status: "REJECTED" }),
            userModel.aggregate([
                { $group: { _id: null, total: { $sum: "$creditBalance" } } }
            ]),
            transactionModel.aggregate([
                { $match: { method: "UPI", status: "APPROVED" } },
                {
                    $group: {
                        _id: null,
                        amount: { $sum: "$amount" },
                        credits: { $sum: "$credits" }
                    }
                }
            ])
        ]);

        const approved = approvedTotals[0] || {};
        return res.json({
            success: true,
            stats: {
                totalUsers,
                pendingPayments,
                approvedPayments,
                rejectedPayments,
                creditsInCirculation: creditTotals[0]?.total || 0,
                approvedRevenue: approved.amount || 0,
                creditsSold: approved.credits || 0
            }
        });
    } catch (error) {
        console.error("Admin overview error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load admin overview."
        });
    }
};

export const getPendingUpiRequests = async (req, res) => {
    try {
        const requests = await transactionModel
            .find({ method: "UPI", status: "PENDING" })
            .populate("userId", "name email")
            .sort({ createdAt: 1 });

        return res.json({ success: true, requests });
    } catch (error) {
        console.error("Pending UPI requests error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to fetch pending requests."
        });
    }
};

// The transaction status change and credit award run in one MongoDB
// transaction. Atlas supports replica-set transactions, preventing a
// server interruption from leaving an approved payment without credits
// or awarding credits twice.
export const reviewUpiRequest = async (req, res) => {
    const { transactionId } = req.params;
    const { action } = req.body || {};

    if (!mongoose.isValidObjectId(transactionId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid transaction ID."
        });
    }

    if (!["APPROVE", "REJECT"].includes(action)) {
        return res.status(400).json({
            success: false,
            message: "Invalid review action."
        });
    }

    const session = await mongoose.startSession();

    try {
        let responseMessage = "";

        await session.withTransaction(async () => {
            const transaction = await transactionModel.findOneAndUpdate(
                {
                    _id: transactionId,
                    method: "UPI",
                    status: "PENDING"
                },
                {
                    $set: {
                        status: action === "APPROVE" ? "APPROVED" : "REJECTED",
                        reviewedAt: new Date(),
                        reviewedBy: req.adminEmail
                    }
                },
                { new: true, session }
            );

            if (!transaction) {
                const error = new Error("This request was already reviewed or does not exist.");
                error.statusCode = 409;
                throw error;
            }

            if (action === "APPROVE") {
                const result = await userModel.updateOne(
                    { _id: transaction.userId },
                    { $inc: { creditBalance: transaction.credits } },
                    { session }
                );

                if (result.modifiedCount !== 1) {
                    throw new Error("The user account could not be credited.");
                }

                responseMessage = "Payment approved and credits awarded.";
            } else {
                responseMessage = "UPI payment request rejected.";
            }
        });

        try {
            await adminAuditModel.create({
                adminEmail: req.adminEmail,
                action: action === "APPROVE" ? "APPROVE_UPI_PAYMENT" : "REJECT_UPI_PAYMENT",
                targetType: "transaction",
                targetId: transactionId,
                details: responseMessage,
                ipAddress: req.ip
            });
        } catch (auditError) {
            console.error("Payment audit write failed:", auditError.message);
        }

        return res.json({ success: true, message: responseMessage });
    } catch (error) {
        console.error("UPI review error:", error);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to process the payment review. No changes were committed."
        });
    } finally {
        await session.endSession();
    }
};
