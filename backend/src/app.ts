import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { noSqlSanitize } from './middleware/sanitize';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import publicStoreRoutes from './routes/publicStoreRoutes';
import customerAuthRoutes from './routes/customerAuthRoutes';
import cartOrderRoutes from './routes/cartOrderRoutes';
import adminAuthRoutes from './routes/adminAuthRoutes';
import adminCatalogRoutes from './routes/adminCatalogRoutes';
import adminOrderRoutes from './routes/adminOrderRoutes';
import adminSettingsUploadRoutes from './routes/adminSettingsUploadRoutes';

export const createApp = () => {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // Separate origin allowlists for Customer/Public APIs vs Admin APIs
  const customerCors = cors({
    origin: (origin, callback) => {
      if (!origin || env.customerOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('Origin not allowed for storefront API'));
    },
    credentials: true,
  });

  const adminCors = cors({
    origin: (origin, callback) => {
      if (!origin || env.adminOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('Origin not allowed for admin API'));
    },
    credentials: true,
  });

  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(noSqlSanitize);

  const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', globalLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'arshit-andhra-pickles-api',
      timestamp: new Date().toISOString(),
    });
  });

  // Admin APIs (strictly Admin origin + Admin middleware)
  app.use('/api/admin', adminCors, adminAuthRoutes);
  app.use('/api/admin', adminCors, adminCatalogRoutes);
  app.use('/api/admin', adminCors, adminOrderRoutes);
  app.use('/api/admin', adminCors, adminSettingsUploadRoutes);

  // Storefront & Customer Auth APIs (Storefront origin)
  app.use('/api/auth', customerCors, customerAuthRoutes);
  app.use('/api', customerCors, publicStoreRoutes);
  app.use('/api', customerCors, cartOrderRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
