
import userModel from "../models/userModel.js";

const adminOnly = async (req, res, next) => {
    try {
        const user = await userModel.findById(req.userId);

        const adminEmail = process.env.ADMIN_EMAIL;

        if (!user || !adminEmail ||
            user.email.toLowerCase() !== adminEmail.toLowerCase()) {
            return res.status(403).json({
                success: false,
                message: "Admin access required."
            });
        }

        req.adminEmail = user.email;
        next();

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Admin authorization failed."
        });
    }
};

export default adminOnly;
