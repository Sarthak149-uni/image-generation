import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import userRouter from './routes/userRoutes.js';
import connectDB from './configs/mongodb.js';
import imageRouter from './routes/imageRoutes.js';
import billingRouter from './routes/billingRoutes.js';
import adminRouter from './routes/adminRoutes.js';

const PORT = process.env.PORT || 4000;
const app = express();

const allowedOrigins = [
    process.env.CLIENT_URL,
    'http://localhost:5173'
].filter(Boolean);

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '10mb' }));
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new Error('Origin is not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'token', 'Authorization']
}));
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    next();
});

app.get('/health', (req, res) => res.status(200).json({ success: true, message: 'SentroxAI API is healthy.' }));
app.use('/api/user', userRouter);
app.use('/api/image', imageRouter);
app.use('/api/billing', billingRouter);
app.use('/api/admin', adminRouter);
app.get('/', (req, res) => res.send('SentroxAI API Working'));

const startServer = async () => {
    try {
        await connectDB();
        app.listen(PORT, () => console.log(`SentroxAI server running on port ${PORT}`));
    } catch (error) {
        console.error('Unable to start SentroxAI server:', error);
        process.exit(1);
    }
};

startServer();
