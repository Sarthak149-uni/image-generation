import express from "express";
import { registerUser, loginUser, userCredits } from "../controllers/UserController.js";
import authUser from "../middlewares/auth.js";
import rateLimit from "../middlewares/rateLimit.js";

const userRouter = express.Router();
const authAttemptLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });
userRouter.post("/register", authAttemptLimit, registerUser);
userRouter.post("/login", authAttemptLimit, loginUser);
userRouter.get("/credits", authUser, userCredits);
export default userRouter;
