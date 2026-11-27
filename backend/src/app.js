import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import { env } from './config/env.js';
import { apiLimiter } from './middleware/rateLimiters.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import healthRoutes from './routes/health.js';
import authRoutes from './routes/auth.js';
import itemRoutes from './routes/items.js';
import claimRoutes from './routes/claimRoutes.js';
import adminRoutes from './routes/admin.js';
import notificationRoutes from './routes/notifications.js';
import statsRoutes from './routes/stats.js';
import { UPLOAD_DIR } from './utils/images.js';
import { ApiError } from './utils/ApiError.js';

const app = express();
app.set('trust proxy', 1); // needed behind Render/Vercel proxies for correct rate limiting

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin(origin, cb) {
    if (!origin || env.clientOrigins.includes(origin)) return cb(null, true);
    cb(new ApiError(403, 'Origin not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '100kb' }));
app.use(mongoSanitize());
app.use('/api', apiLimiter);

app.use('/api/health', healthRoutes);
app.use('/uploads', express.static(UPLOAD_DIR));
app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/stats', statsRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
