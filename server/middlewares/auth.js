import jwt from "jsonwebtoken";
import userModel from "../models/userModel.js";

const authUser = async (req, res, next) => {
    const token = req.headers.token || req.headers.authorization?.replace(/^Bearer\s+/i, "");
    if (!token) return res.status(401).json({ success: false, message: "Not authorized. Please log in." });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (!decoded.id) return res.status(401).json({ success: false, message: "Invalid authentication token." });
        const user = await userModel.findById(decoded.id).select("name email isActive");
        if (!user) return res.status(401).json({ success: false, message: "Account not found." });
        if (user.isActive === false) return res.status(403).json({ success: false, message: "This account has been suspended. Contact support." });
        req.userId = decoded.id;
        req.user = user;
        req.body = req.body || {};
        req.body.userId = decoded.id;
        next();
    } catch (error) {
        if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
            return res.status(401).json({ success: false, message: "Session expired. Please log in again." });
        }
        console.error("Authentication error:", error);
        return res.status(500).json({ success: false, message: "Authentication could not be completed." });
    }
};

export default authUser;
