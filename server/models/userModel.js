
import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: true
    },
    creditBalance: {
        type: Number,
        default: 50,
        min: 0
    },
    demoPlansClaimed: {
        type: [String],
        default: []
    }
});

const userModel =
    mongoose.models.user || mongoose.model("user", userSchema);

export default userModel;
