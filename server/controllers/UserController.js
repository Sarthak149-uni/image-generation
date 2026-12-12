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
        return res.status(201).json({ success: true, token: issueToken(user), user: { name: user.name } });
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
        return res.json({ success: true, token: issueToken(user), user: { name: user.name } });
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
        return res.json({ success: true, credits: user.creditBalance, isAdmin, user: { name: user.name } });
    } catch (error) {
        console.error("Credit retrieval error:", error);
        return res.status(500).json({ success: false, message: "Unable to retrieve credits." });
    }
};

export { registerUser, loginUser, userCredits };
