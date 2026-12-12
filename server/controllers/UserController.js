import userModel from "../models/userModel.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const issueToken = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

const registerUser = async (req, res) => {
    try {
        const { name, email, password } = req.body || {};
        if (!name?.trim() || !email?.trim() || !password) return res.status(400).json({ success: false, message: "Name, email and password are required." });
        if (name.trim().length > 80 || email.trim().length > 254) return res.status(400).json({ success: false, message: "Name or email is too long." });
        if (password.length < 8) return res.status(400).json({ success: false, message: "Password must contain at least 8 characters." });
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return res.status(400).json({ success: false, message: "Enter a valid email address." });

        const normalizedEmail = email.trim().toLowerCase();
        if (await userModel.findOne({ email: normalizedEmail })) return res.status(409).json({ success: false, message: "Email is already registered." });

        const user = await userModel.create({
            name: name.trim(), email: normalizedEmail,
            password: await bcrypt.hash(password, 12),
            creditBalance: 50
        });
        return res.status(201).json({ success: true, token: issueToken(user), user: { name: user.name, email: user.email } });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "Email is already registered." });
        console.error("Registration error:", error);
        return res.status(500).json({ success: false, message: "Unable to register user." });
    }
};

const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body || {};
        if (!email || !password) return res.status(400).json({ success: false, message: "Email and password are required." });
        const user = await userModel.findOne({ email: email.trim().toLowerCase() }).select("+password");
        if (!user) return res.status(401).json({ success: false, message: "Invalid email or password." });
        if (user.isActive === false) return res.status(403).json({ success: false, message: "This account has been suspended. Contact support." });
        if (!(await bcrypt.compare(password, user.password))) return res.status(401).json({ success: false, message: "Invalid email or password." });
        return res.json({ success: true, token: issueToken(user), user: { name: user.name, email: user.email } });
    } catch (error) {
        console.error("Login error:", error);
        return res.status(500).json({ success: false, message: "Unable to login." });
    }
};

const userCredits = async (req, res) => {
    try {
        const user = await userModel.findById(req.userId).select("name email creditBalance");
        if (!user) return res.status(404).json({ success: false, message: "User not found." });
        const isAdmin = Boolean(process.env.ADMIN_EMAIL && user.email.toLowerCase() === process.env.ADMIN_EMAIL.trim().toLowerCase());
        return res.json({ success: true, credits: user.creditBalance, isAdmin, user: { name: user.name, email: user.email } });
    } catch (error) {
        console.error("Credit retrieval error:", error);
        return res.status(500).json({ success: false, message: "Unable to retrieve credits." });
    }
};


const updateProfile = async (req, res) => {
    try {
        const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
        if (!name || name.length > 80) return res.status(400).json({ success: false, message: "Name must be between 1 and 80 characters." });
        const user = await userModel.findByIdAndUpdate(req.userId, { $set: { name } }, { new: true, runValidators: true }).select("name email creditBalance");
        if (!user) return res.status(404).json({ success: false, message: "User not found." });
        return res.json({ success: true, user: { name: user.name, email: user.email }, credits: user.creditBalance });
    } catch (error) {
        console.error("Profile update error:", error);
        return res.status(500).json({ success: false, message: "Unable to update profile." });
    }
};

const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body || {};
        if (typeof currentPassword !== "string" || typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 128) {
            return res.status(400).json({ success: false, message: "Enter your current password and a new password of at least 8 characters." });
        }
        const user = await userModel.findById(req.userId).select("+password");
        if (!user || !(await bcrypt.compare(currentPassword, user.password))) {
            return res.status(400).json({ success: false, message: "Current password is incorrect." });
        }
        user.password = await bcrypt.hash(newPassword, 12);
        await user.save();
        return res.json({ success: true, message: "Password updated successfully. Sign in again on other devices if needed." });
    } catch (error) {
        console.error("Password update error:", error);
        return res.status(500).json({ success: false, message: "Unable to update password." });
    }
};

export { registerUser, loginUser, userCredits, updateProfile, changePassword };
