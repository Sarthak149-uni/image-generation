import mongoose from "mongoose";

const userCollectionsSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true, unique: true, index: true },
    collections: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

export default mongoose.models.userCollections || mongoose.model("userCollections", userCollectionsSchema);
