import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import {
  ADMIN_PREVIEW_ORIGIN_PATTERN,
  CUSTOMER_PREVIEW_ORIGIN_PATTERN,
  env,
  isOriginAllowed,
  normalizeOrigin,
} from './config/env';
import { noSqlSanitize } from './middleware/sanitize';
import { HttpError, errorHandler, notFoundHandler } from './middleware/errorHandler';
import publicStoreRoutes from './routes/publicStoreRoutes';
import customerAuthRoutes from './routes/customerAuthRoutes';
import customerProfileRoutes from './routes/customerProfileRoutes';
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

  const createCorsMiddleware = (
    allowedOrigins: string[],
    denyMessage: string,
    previewPattern?: RegExp
  ) =>
    cors((req, callback) => {
      const rawOrigin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
      const normalizedOrigin = rawOrigin ? normalizeOrigin(rawOrigin) : undefined;
      if (!normalizedOrigin || isOriginAllowed(normalizedOrigin, allowedOrigins, previewPattern)) {
        callback(null, {
          origin: true,
          credentials: true,
          methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type', 'Authorization', 'X-Idempotency-Key'],
          optionsSuccessStatus: 204,
        });
        return;
      }
      const expressReq = req as express.Request;
      const requestPath = (expressReq.originalUrl || expressReq.url || '/').split('?')[0];
      console.warn(`CORS blocked origin: ${rawOrigin} (${requestPath})`);
      callback(new HttpError(403, denyMessage));
    });

  // Separate origin allowlists for Customer/Public APIs vs Admin APIs
  const customerCors = createCorsMiddleware(
    env.customerOrigins,
    'Origin not allowed for storefront API',
    CUSTOMER_PREVIEW_ORIGIN_PATTERN
  );
  const adminCors = createCorsMiddleware(
    env.adminOrigins,
    'Origin not allowed for admin API',
    ADMIN_PREVIEW_ORIGIN_PATTERN
  );

  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(noSqlSanitize);

  // Explicit OPTIONS preflight handling before rate limiting and routes
  app.options('/api/admin/*', adminCors);
  app.options('/api/*', customerCors);
  app.options('/customer/*', customerCors);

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
  app.use('/api/customer', customerCors, customerProfileRoutes);
  app.use('/customer', customerCors, customerProfileRoutes);
  app.use('/api', customerCors, publicStoreRoutes);
  app.use('/api', customerCors, cartOrderRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
