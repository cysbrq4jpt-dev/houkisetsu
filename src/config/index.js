import dotenv from 'dotenv';

dotenv.config();

export const config = {
  // Server
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  // LINE Messaging API
  line: {
    channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN,
    channelSecret: process.env.LINE_CHANNEL_SECRET,
  },

  // OpenClaw Gateway
  openclaw: {
    gatewayUrl: process.env.OPENCLAW_GATEWAY_URL || 'http://localhost:18789',
    gatewayToken: process.env.OPENCLAW_GATEWAY_TOKEN,
    timeout: parseInt(process.env.OPENCLAW_TIMEOUT || '120000', 10),
  },

  // Logging
  logLevel: process.env.LOG_LEVEL || 'info',

  // Rate limiting
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX || '60', 10),
  },
};

export function validateConfig() {
  const required = [
    ['LINE_CHANNEL_ACCESS_TOKEN', config.line.channelAccessToken],
    ['LINE_CHANNEL_SECRET', config.line.channelSecret],
  ];

  const missing = required.filter(([name, value]) => !value);

  if (missing.length > 0) {
    const missingNames = missing.map(([name]) => name).join(', ');
    throw new Error(`Missing required environment variables: ${missingNames}`);
  }

  return true;
}
