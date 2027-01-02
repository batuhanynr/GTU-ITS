import { changelog } from './changelog.js';
import { demo, demoEnabled } from './portal/demo.js';
import portal from "./portal/router.js";
import tutanak from './tutanak/router.js';
import aktarim from './aktarim/router.js';
import staj from './staj/router.js';
import formlar from './formlar/router.js';
import asistan from './asistan/router.js';
import { pilotDelivery } from './routes/pilotDelivery.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import prisma from './config/prisma.js';

// Import routes
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import departmentRoutes from './routes/departmentRoutes.js';
import studentRoutes from './routes/studentRoutes.js';
import gradingRoutes from './routes/gradingRoutes.js';
import internshipRoutes from './routes/internshipRoutes.js';
import curriculumRoutes from './routes/curriculumRoutes.js';
import { errorMiddleware } from './shared/errorMiddleware.js';

// Load environment variables
dotenv.config();

if (process.env.DEMO_MODE === 'true' && !demoEnabled()) {
    throw new Error('DEMO_MODE requires APP_ENV=local or APP_ENV=staging.');
}

// Create express app
const app = express();

// Trust the single Nginx hop so rate limiting keys on the real client IP.
app.set('trust proxy', 1);

// Security headers. CSP is left off because this process serves a JSON API, not the
// SPA (Nginx serves and sets a page CSP for the built app); CORP is cross-origin so the
// separately-hosted frontend can read API responses.
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

// Restrict browser origins to the configured client(s). With no CLIENT_URL set
// (local dev, tests, e2e) CORS stays permissive so nothing is blocked.
const allowedOrigins = (process.env.CLIENT_URL || '')
    .split(',').map(origin => origin.trim()).filter(Boolean);
app.use(cors(allowedOrigins.length ? { origin: allowedOrigins, credentials: true } : {}));

app.use(express.json());

// Make prisma available to all routes via req.app.locals
app.locals.prisma = prisma;

// API Routes
app.get('/', (req, res) => {
    res.send('Staj Takip Sistemi Back-end (PostgreSQL + Prisma) Çalışıyor! 🚀');
});

// A release is healthy only when its database is reachable.
app.get('/api/health', async (req, res) => {
    try {
        await prisma.$queryRaw`SELECT 1`;
        res.json({ status: 'ok' });
    } catch {
        res.status(503).json({ status: 'unavailable' });
    }
});

// Keep pilot files outside the web root and the production API.
if (process.env.NODE_ENV !== 'production' && process.env.HOST === '127.0.0.1' && process.env.PILOT_DELIVERY_DIR) {
    app.use('/api/pilot/delivery', pilotDelivery(process.env.PILOT_DELIVERY_DIR));
}

// Mount routes
app.use("/api/portal", portal);
app.use("/api/demo", demo);
app.use('/api/tutanak', tutanak);
app.use('/api/aktarim', aktarim);
app.use('/api/formlar', formlar);
app.use('/api/asistan', asistan);
app.use('/api', staj);
app.use("/api", changelog);
app.use('/api', authRoutes);
app.use('/api', userRoutes);
app.use('/api', departmentRoutes);
app.use('/api', studentRoutes);
app.use('/api', gradingRoutes);
app.use('/api', internshipRoutes);
app.use('/api', curriculumRoutes);

// Central error handling: typed AppErrors become their HTTP response, everything else a 500.
app.use(errorMiddleware);

export default app;
