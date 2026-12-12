
import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
        required: true
    },
    plan: {
        type: String,
        required: true
    },
    amount: {
        type: Number,
        required: true
    },
    credits: {
        type: Number,
        required: true
    },
    method: {
        type: String,
        enum: ["DEMO", "UPI"],
        required: true
    },
    status: {
        type: String,
        enum: ["COMPLETED", "PENDING", "APPROVED", "REJECTED"],
        required: true
    },
    utr: {
        type: String,
        trim: true,
        uppercase: true,
        sparse: true,
        unique: true
    },
    reviewedAt: {
        type: Date,
        default: null
    },
    reviewedBy: {
        type: String,
        default: null
    }
}, {
    timestamps: true
});

const transactionModel =
    mongoose.models.transaction ||
    mongoose.model("transaction", transactionSchema);

export default transactionModel;
