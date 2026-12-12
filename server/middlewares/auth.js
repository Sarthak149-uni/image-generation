
import jwt from "jsonwebtoken";

const authUser = async (req, res, next) => {
    const token = req.headers.token;

    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Not Authorized. Login Again"
        });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (!decoded.id) {
            return res.status(401).json({
                success: false,
                message: "Invalid authentication token."
            });
        }

        req.userId = decoded.id;

        // Preserve compatibility with existing controllers.
        req.body = req.body || {};
        req.body.userId = decoded.id;

        next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Session expired. Please login again."
        });
    }
};

export default authUser;
