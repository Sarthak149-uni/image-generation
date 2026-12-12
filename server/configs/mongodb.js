
import mongoose from 'mongoose'

const connectDB = async () => {
    try {
        const mongoURI = process.env.MONGODB_URI

        if (!mongoURI) {
            throw new Error('MONGODB_URI is missing from environment variables')
        }

        // Remove trailing slashes before adding database name.
        const cleanURI = mongoURI.replace(/\/+$/, '')

        await mongoose.connect(`${cleanURI}/ai-image`)

        console.log('Database Connected')
    } catch (error) {
        console.error('MongoDB Connection Error:', error.message)
        process.exit(1)
    }
}

export default connectDB
