
import userModel from "../models/userModel.js";
import transactionModel from "../models/transactionModel.js";

// Keep pricing on the backend. Never trust client-supplied credits or amounts.
const PLANS = {
    Basic: { amount: 10, credits: 100 },
    Advanced: { amount: 50, credits: 500 },
    Business: { amount: 250, credits: 5000 }
};

// 1. Free demonstration checkout
export const demoPurchase = async (req, res) => {
    try {
        const { planId } = req.body;
        const plan = PLANS[planId];

        if (!plan) {
            return res.status(400).json({
                success: false,
                message: "Invalid plan."
            });
        }

        // Atomically allow each account to claim each demo plan once.
        const user = await userModel.findOneAndUpdate(
            {
                _id: req.userId,
                demoPlansClaimed: { $ne: planId }
            },
            {
                $inc: { creditBalance: plan.credits },
                $addToSet: { demoPlansClaimed: planId }
            },
            { new: true }
        );

        if (!user) {
            return res.status(409).json({
                success: false,
                message: "You have already claimed this demo plan."
            });
        }

        try {
            await transactionModel.create({
                userId: user._id,
                plan: planId,
                amount: 0,
                credits: plan.credits,
                method: "DEMO",
                status: "COMPLETED"
            });
        } catch (error) {
            // Roll back the credit change if transaction recording fails.
            await userModel.updateOne(
                { _id: user._id },
                {
                    $inc: { creditBalance: -plan.credits },
                    $pull: { demoPlansClaimed: planId }
                }
            );
            throw error;
        }

        return res.json({
            success: true,
            message: "Demo credits added successfully.",
            creditsAdded: plan.credits,
            creditBalance: user.creditBalance
        });

    } catch (error) {
        console.error("Demo purchase error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to complete demo checkout."
        });
    }
};


// 2. Submit a manual UPI payment request
export const createUpiRequest = async (req, res) => {
    try {
        const { planId, utr } = req.body;
        const plan = PLANS[planId];

        if (!plan) {
            return res.status(400).json({
                success: false,
                message: "Invalid plan."
            });
        }

        const cleanUtr = String(utr || "")
            .trim()
            .toUpperCase();

        if (!/^[A-Z0-9]{8,20}$/.test(cleanUtr)) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid UPI transaction reference."
            });
        }

        const user = await userModel.findById(req.userId);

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
            message: "UPI request submitted. Awaiting admin verification.",
            transactionId: transaction._id
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This UPI reference has already been submitted."
            });
        }

        console.error("UPI submission error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to submit UPI request."
        });
    }
};


// 3. Get logged-in user's transaction history
export const getMyTransactions = async (req, res) => {
    try {
        const transactions = await transactionModel
            .find({ userId: req.userId })
            .sort({ createdAt: -1 })
            .limit(50)
            .select("-__v");

        return res.json({
            success: true,
            transactions
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to fetch transaction history."
        });
    }
};


// 4. Admin: view pending UPI requests
export const getPendingUpiRequests = async (req, res) => {
    try {
        const requests = await transactionModel
            .find({ method: "UPI", status: "PENDING" })
            .populate("userId", "name email")
            .sort({ createdAt: 1 });

        return res.json({
            success: true,
            requests
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to fetch pending requests."
        });
    }
};


// 5. Admin: approve or reject a UPI request
export const reviewUpiRequest = async (req, res) => {
    try {
        const { transactionId } = req.params;
        const { action } = req.body;

        if (!["APPROVE", "REJECT"].includes(action)) {
            return res.status(400).json({
                success: false,
                message: "Invalid review action."
            });
        }

        const nextStatus = action === "APPROVE"
            ? "APPROVED"
            : "REJECTED";

        // Claim the pending request exactly once.
        const transaction = await transactionModel.findOneAndUpdate(
            {
                _id: transactionId,
                method: "UPI",
                status: "PENDING"
            },
            {
                $set: {
                    status: nextStatus,
                    reviewedAt: new Date(),
                    reviewedBy: req.adminEmail
                }
            },
            { new: true }
        );

        if (!transaction) {
            return res.status(404).json({
                success: false,
                message: "Request not found or already reviewed."
            });
        }

        if (action === "APPROVE") {
            const updatedUser = await userModel.updateOne(
                { _id: transaction.userId },
                { $inc: { creditBalance: transaction.credits } }
            );

            if (updatedUser.modifiedCount !== 1) {
                // Restore pending status if crediting failed.
                await transactionModel.updateOne(
                    { _id: transaction._id, status: "APPROVED" },
                    {
                        $set: { status: "PENDING" },
                        $unset: { reviewedBy: 1, reviewedAt: 1 }
                    }
                );

                throw new Error("Unable to credit user account.");
            }
        }

        return res.json({
            success: true,
            message: action === "APPROVE"
                ? "UPI payment approved and credits awarded."
                : "UPI request rejected."
        });

    } catch (error) {
        console.error("UPI review error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to process the review."
        });
    }
};
