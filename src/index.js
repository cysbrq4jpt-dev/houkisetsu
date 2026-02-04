import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config, validateConfig } from './config/index.js';
import { lineMiddleware } from './services/line.js';
import { healthCheck as openclawHealthCheck } from './services/openclaw.js';
import { handleWebhookEvents } from './handlers/message.js';
import { logger } from './utils/logger.js';

// Validate configuration
try {
  validateConfig();
} catch (error) {
  logger.error('Configuration error', { error: error.message });
  process.exit(1);
}

const app = express();

// Security middleware
app.use(helmet());

// Rate limiting
const limiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  message: { error: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/webhook', limiter);

// Trust proxy for proper IP detection behind reverse proxy
app.set('trust proxy', 1);

// Health check endpoint
app.get('/health', async (req, res) => {
  const openclawStatus = await openclawHealthCheck();

  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: {
      line: 'ok',
      openclaw: openclawStatus ? 'ok' : 'unavailable',
    },
  });
});

// LINE webhook endpoint
// 開発モードでは署名検証をスキップし express.json() のみで body をパース
const webhookMiddleware = config.nodeEnv === 'development' ? express.json() : lineMiddleware;
app.post('/webhook', webhookMiddleware, async (req, res) => {
  try {
    const events = req.body.events;

    if (!events || events.length === 0) {
      return res.status(200).json({ message: 'No events' });
    }

    logger.info('Webhook received', { eventCount: events.length });

    // Process events asynchronously
    handleWebhookEvents(events).catch((error) => {
      logger.error('Error processing events', { error: error.message });
    });

    // Respond immediately to LINE
    res.status(200).json({ message: 'OK' });
  } catch (error) {
    logger.error('Webhook error', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Error handling for LINE middleware
app.use((err, req, res, next) => {
  if (err.name === 'SignatureValidationFailed') {
    logger.warn('Invalid LINE signature');
    return res.status(401).json({ error: 'Invalid signature' });
  }

  logger.error('Unhandled error', { error: err.message });
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Start server
const server = app.listen(config.port, () => {
  logger.info(`OpenClaw LINE Bridge started`, {
    port: config.port,
    env: config.nodeEnv,
  });
  logger.info(`Webhook URL: http://localhost:${config.port}/webhook`);
  logger.info(`Health check: http://localhost:${config.port}/health`);
});

// Graceful shutdown
const shutdown = async (signal) => {
  logger.info(`${signal} received, shutting down gracefully`);

  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });

  // Force close after 10 seconds
  setTimeout(() => {
    logger.warn('Forcing shutdown');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
