import express from "express";
import { registerUser, loginUser, userCredits, updateProfile, changePassword } from "../controllers/UserController.js";
import authUser from "../middlewares/auth.js";
import rateLimit from "../middlewares/rateLimit.js";

const userRouter = express.Router();
const authAttemptLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });
userRouter.post("/register", authAttemptLimit, registerUser);
userRouter.post("/login", authAttemptLimit, loginUser);
userRouter.get("/credits", authUser, userCredits);
userRouter.patch("/profile", authUser, updateProfile);
userRouter.patch("/password", authUser, changePassword);
export default userRouter;
