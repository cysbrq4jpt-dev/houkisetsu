import axios from 'axios';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

const openclawClient = axios.create({
  baseURL: config.openclaw.gatewayUrl,
  timeout: config.openclaw.timeout,
  headers: {
    'Content-Type': 'application/json',
    ...(config.openclaw.gatewayToken && {
      Authorization: `Bearer ${config.openclaw.gatewayToken}`,
    }),
  },
});

// Request/response logging
openclawClient.interceptors.request.use(
  (request) => {
    logger.debug('OpenClaw request', {
      method: request.method,
      url: request.url,
    });
    return request;
  },
  (error) => {
    logger.error('OpenClaw request error', { error: error.message });
    return Promise.reject(error);
  }
);

openclawClient.interceptors.response.use(
  (response) => {
    logger.debug('OpenClaw response', { status: response.status });
    return response;
  },
  (error) => {
    logger.error('OpenClaw response error', {
      status: error.response?.status,
      message: error.message,
    });
    return Promise.reject(error);
  }
);

// In-memory conversation storage (replace with Redis/database in production)
const conversations = new Map();

/**
 * Send a message to OpenClaw and get a response
 */
export async function chat(userId, message, userProfile = null) {
  try {
    // Get or create conversation context
    let conversation = conversations.get(userId);
    if (!conversation) {
      conversation = {
        messages: [],
        userId,
        userProfile,
        createdAt: new Date().toISOString(),
      };
      conversations.set(userId, conversation);
    }

    // Add user message to history
    conversation.messages.push({
      role: 'user',
      content: message,
      timestamp: new Date().toISOString(),
    });

    // Prepare context for OpenClaw
    const context = {
      user: {
        id: userId,
        displayName: userProfile?.displayName || 'LINE User',
        platform: 'line',
      },
      conversation: {
        history: conversation.messages.slice(-10), // Last 10 messages for context
      },
    };

    // Send to OpenClaw gateway
    const response = await openclawClient.post('/api/chat', {
      message,
      context,
      stream: false,
    });

    const assistantMessage = response.data.response || response.data.message || 'I apologize, but I could not generate a response.';

    // Add assistant response to history
    conversation.messages.push({
      role: 'assistant',
      content: assistantMessage,
      timestamp: new Date().toISOString(),
    });

    // Limit conversation history
    if (conversation.messages.length > 50) {
      conversation.messages = conversation.messages.slice(-50);
    }

    return assistantMessage;
  } catch (error) {
    logger.error('OpenClaw chat error', {
      userId,
      error: error.message,
      status: error.response?.status,
    });

    // Return user-friendly error message
    if (error.code === 'ECONNREFUSED') {
      return 'OpenClawサービスに接続できません。しばらくしてからお試しください。';
    }

    if (error.response?.status === 429) {
      return 'リクエストが多すぎます。しばらくしてからお試しください。';
    }

    if (error.response?.status === 503) {
      return 'サービスが一時的に利用できません。しばらくしてからお試しください。';
    }

    return 'エラーが発生しました。しばらくしてからお試しください。';
  }
}

/**
 * Clear conversation history for a user
 */
export function clearConversation(userId) {
  conversations.delete(userId);
  logger.info('Conversation cleared', { userId });
}

/**
 * Check OpenClaw gateway health
 */
export async function healthCheck() {
  try {
    const response = await openclawClient.get('/health', { timeout: 5000 });
    return response.status === 200;
  } catch (error) {
    logger.warn('OpenClaw health check failed', { error: error.message });
    return false;
  }
}
