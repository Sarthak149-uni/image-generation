import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import userRouter from './routes/userRoutes.js';
import connectDB from './configs/mongodb.js';
import imageRouter from './routes/imageRoutes.js';
import billingRouter from './routes/billingRoutes.js';

const PORT = process.env.PORT || 4000;
const app = express();

const allowedOrigins = [
    process.env.CLIENT_URL,
    'http://localhost:5173'
].filter(Boolean);

app.use(express.json({ limit: '2mb' }));
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error('Origin is not allowed by CORS'));
    }
}));

app.get('/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'SentroxAI API is healthy.'
    });
});

app.use('/api/user', userRouter);
app.use('/api/image', imageRouter);
app.use('/api/billing', billingRouter);

app.get('/', (req, res) => res.send('SentroxAI API Working'));

const startServer = async () => {
    try {
        await connectDB();
        app.listen(PORT, () => {
            console.log(`SentroxAI server running on port ${PORT}`);
        });
    } catch (error) {
        console.error('Unable to start SentroxAI server:', error);
        process.exit(1);
    }
};

startServer();
