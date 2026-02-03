import * as line from '@line/bot-sdk';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

const lineConfig = {
  channelAccessToken: config.line.channelAccessToken,
  channelSecret: config.line.channelSecret,
};

export const lineClient = new line.messagingApi.MessagingApiClient({
  channelAccessToken: config.line.channelAccessToken,
});

export const lineMiddleware = line.middleware(lineConfig);

/**
 * Send a text message reply to a LINE user
 */
export async function replyMessage(replyToken, text) {
  try {
    await lineClient.replyMessage({
      replyToken,
      messages: [
        {
          type: 'text',
          text,
        },
      ],
    });
    logger.debug('Reply sent successfully');
  } catch (error) {
    logger.error('Failed to send LINE reply', { error: error.message });
    throw error;
  }
}

/**
 * Send a push message to a LINE user
 */
export async function pushMessage(userId, text) {
  try {
    await lineClient.pushMessage({
      to: userId,
      messages: [
        {
          type: 'text',
          text,
        },
      ],
    });
    logger.debug('Push message sent successfully', { userId });
  } catch (error) {
    logger.error('Failed to send LINE push message', { error: error.message, userId });
    throw error;
  }
}

/**
 * Send a typing indicator
 */
export async function showLoadingAnimation(chatId) {
  try {
    await lineClient.showLoadingAnimation({
      chatId,
      loadingSeconds: 60,
    });
  } catch (error) {
    // Loading animation is optional, don't throw
    logger.debug('Could not show loading animation', { error: error.message });
  }
}

/**
 * Get user profile
 */
export async function getUserProfile(userId) {
  try {
    const profile = await lineClient.getProfile(userId);
    return profile;
  } catch (error) {
    logger.error('Failed to get user profile', { error: error.message, userId });
    return null;
  }
}
