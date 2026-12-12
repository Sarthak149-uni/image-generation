import 'dotenv/config';
import express from 'express'
import cors from 'cors'
import userRouter from './routes/userRoutes.js';
import connectDB from './configs/mongodb.js';
import imageRouter from './routes/imageRoutes.js';
import billingRouter from './routes/billingRoutes.js';
// App Config
const PORT = process.env.PORT || 4000
const app = express();

const allowedOrigins = [
    process.env.CLIENT_URL,
    'http://localhost:5173',
].filter(Boolean)

// Initialize database before accepting requests.
await connectDB()

// Initialize middleware
app.use(express.json({ limit: '2mb' }))
app.use(cors({
    origin: (origin, callback) => {
        // Allow server-to-server and health checks without an Origin header.
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true)
        }
        return callback(new Error('Origin is not allowed by CORS'))
    },
}))

// Health check for deployment monitoring
app.get('/health', (req, res) => {
    res.status(200).json({ success: true, message: 'Image generation API is healthy.' })
})

// API routes
app.use('/api/user', userRouter)
app.use('/api/image', imageRouter)

app.get('/', (req, res) => res.send('API Working'))

app.listen(PORT, () => console.log('Server running on port ' + PORT));
app.use('/api/billing', billingRouter);