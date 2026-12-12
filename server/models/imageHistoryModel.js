import mongoose from "mongoose";

const imageHistorySchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true, index: true },
    prompt: { type: String, required: true, maxlength: 1000 },
    provider: { type: String, default: "cloudflare" },
    isFavorite: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null, index: true },
    imageData: { type: String, required: true },
}, { timestamps: true });

imageHistorySchema.index({ createdAt: -1 });
export default mongoose.models.imageHistory || mongoose.model("imageHistory", imageHistorySchema);
