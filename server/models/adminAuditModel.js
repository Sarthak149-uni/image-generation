import mongoose from "mongoose";

const adminAuditSchema = new mongoose.Schema({
    adminEmail: { type: String, required: true },
    action: { type: String, required: true },
    targetType: { type: String, default: "system" },
    targetId: { type: String, default: "" },
    details: { type: String, default: "" },
    ipAddress: { type: String, default: "" },
}, { timestamps: true });

adminAuditSchema.index({ createdAt: -1 });
export default mongoose.models.adminAudit || mongoose.model("adminAudit", adminAuditSchema);
