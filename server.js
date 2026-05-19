require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const chatRoutes = require('./routes/chatRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// ── Security Headers ──────────────────────────────────────────────
app.use(helmet());

// ── CORS ──────────────────────────────────────────────────────────
const allowedOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    process.env.CLIENT_URL,
].filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (e.g. curl, Postman, mobile apps)
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error(`CORS: Origin "${origin}" not allowed.`));
        }
    },
    credentials: true,
}));

// ── Body Parsing ──────────────────────────────────────────────────
app.use(express.json({ limit: '10kb' })); // Reject oversized payloads

// ── Rate Limiting ─────────────────────────────────────────────────
const chatLimiter = rateLimit({
    windowMs: 60 * 1000,  // 1 minute
    max: 20,              // 20 requests per minute per IP
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait a moment and try again.' },
});
app.use('/api/chat', chatLimiter);

// ── Health Check ──────────────────────────────────────────────────
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
        time: new Date().toISOString(),
    });
});

// ── Routes ────────────────────────────────────────────────────────
app.use('/api', chatRoutes);

// ── 404 Handler ───────────────────────────────────────────────────
app.use((req, res) => {
    res.status(404).json({ error: `Route ${req.method} ${req.url} not found.` });
});

// ── Global Error Handler (Express v5) ────────────────────────────
app.use((err, req, res, next) => {
    console.error('Unhandled Error:', err.stack || err.message);
    res.status(err.status || 500).json({
        error: process.env.NODE_ENV === 'production'
            ? 'Internal Server Error'
            : err.message,
    });
});

// ── MongoDB Connection ────────────────────────────────────────────
mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
    retryWrites: true,
})
    .then(() => console.log('✅ MongoDB connected'))
    .catch(err => {
        console.error('❌ MongoDB connection failed:', err.message);
        process.exit(1);
    });

// ── Start Server ──────────────────────────────────────────────────
// Do NOT bind to '127.0.0.1' — must bind to 0.0.0.0 for cloud deployments
app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
});
