import { replyMessage, showLoadingAnimation, getUserProfile } from '../services/line.js';
import { chat, clearConversation } from '../services/openclaw.js';
import { logger } from '../utils/logger.js';

// Command handlers
const commands = {
  '/help': handleHelpCommand,
  '/clear': handleClearCommand,
  '/reset': handleClearCommand,
  'ヘルプ': handleHelpCommand,
  'リセット': handleClearCommand,
};

/**
 * Handle incoming LINE webhook events
 */
export async function handleWebhookEvents(events) {
  const results = await Promise.all(
    events.map((event) => handleEvent(event))
  );
  return results;
}

/**
 * Handle a single LINE event
 */
async function handleEvent(event) {
  logger.info('Received event', {
    type: event.type,
    userId: event.source?.userId,
  });

  switch (event.type) {
    case 'message':
      return handleMessageEvent(event);

    case 'follow':
      return handleFollowEvent(event);

    case 'unfollow':
      return handleUnfollowEvent(event);

    case 'join':
      return handleJoinEvent(event);

    case 'leave':
      return handleLeaveEvent(event);

    default:
      logger.debug('Unhandled event type', { type: event.type });
      return null;
  }
}

/**
 * Handle message events
 */
async function handleMessageEvent(event) {
  const { message, replyToken, source } = event;
  const userId = source.userId;

  // Only handle text messages for now
  if (message.type !== 'text') {
    return replyMessage(
      replyToken,
      'テキストメッセージのみ対応しています。'
    );
  }

  const text = message.text.trim();
  logger.info('Received message', { userId, text: text.substring(0, 50) });

  // Check for commands
  const command = commands[text] || commands[text.toLowerCase()];
  if (command) {
    return command(event);
  }

  // Show typing indicator
  await showLoadingAnimation(userId);

  try {
    // Get user profile for context
    const profile = await getUserProfile(userId);

    // Send to OpenClaw and get response
    const response = await chat(userId, text, profile);

    // Reply to user
    return replyMessage(replyToken, response);
  } catch (error) {
    logger.error('Error handling message', { error: error.message, userId });
    return replyMessage(
      replyToken,
      'エラーが発生しました。しばらくしてからお試しください。'
    );
  }
}

/**
 * Handle follow events (user adds bot as friend)
 */
async function handleFollowEvent(event) {
  const { replyToken, source } = event;
  const userId = source.userId;

  logger.info('New follower', { userId });

  const profile = await getUserProfile(userId);
  const displayName = profile?.displayName || 'ユーザー';

  const welcomeMessage = `${displayName}さん、こんにちは！

OpenClaw AI アシスタントへようこそ！

私はAIを搭載したアシスタントです。質問や相談、何でもお気軽にメッセージを送ってください。

【使い方】
・質問や相談をメッセージで送信
・「ヘルプ」で使い方を表示
・「リセット」で会話履歴をクリア

何かお手伝いできることはありますか？`;

  return replyMessage(replyToken, welcomeMessage);
}

/**
 * Handle unfollow events (user removes bot as friend)
 */
async function handleUnfollowEvent(event) {
  const userId = event.source.userId;
  logger.info('User unfollowed', { userId });

  // Clear conversation data
  clearConversation(userId);

  return null;
}

/**
 * Handle join events (bot joins a group)
 */
async function handleJoinEvent(event) {
  const { replyToken, source } = event;
  const groupId = source.groupId || source.roomId;

  logger.info('Joined group/room', { groupId });

  const welcomeMessage = `グループに参加しました！

OpenClaw AI アシスタントです。
メッセージを送ると、AIがお答えします。

「ヘルプ」で使い方を確認できます。`;

  return replyMessage(replyToken, welcomeMessage);
}

/**
 * Handle leave events (bot leaves a group)
 */
async function handleLeaveEvent(event) {
  const groupId = event.source.groupId || event.source.roomId;
  logger.info('Left group/room', { groupId });
  return null;
}

/**
 * Help command handler
 */
async function handleHelpCommand(event) {
  const helpMessage = `【OpenClaw AI アシスタント ヘルプ】

■ 基本的な使い方
メッセージを送ると、AIが応答します。
質問、相談、翻訳、要約など、様々なことができます。

■ コマンド
・「ヘルプ」- この説明を表示
・「リセット」- 会話履歴をクリア

■ ヒント
・具体的に質問すると、より良い回答が得られます
・前の会話の文脈を覚えているので、続けて質問できます

何かご不明な点があれば、お気軽にお聞きください！`;

  return replyMessage(event.replyToken, helpMessage);
}

/**
 * Clear command handler
 */
async function handleClearCommand(event) {
  const userId = event.source.userId;
  clearConversation(userId);

  return replyMessage(
    event.replyToken,
    '会話履歴をクリアしました。新しい会話を始めましょう！'
  );
}
