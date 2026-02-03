# OpenClaw LINE Integration

OpenClaw AI アシスタントを LINE Messaging API と連携させるブリッジサービスです。

## 概要

このプロジェクトは、[OpenClaw](https://github.com/openclaw/openclaw) AI アシスタントを LINE ボットとして利用できるようにします。ユーザーは LINE アプリから直接 OpenClaw と会話できます。

## 機能

- LINE Messaging API との完全な統合
- OpenClaw ゲートウェイとの接続
- 会話コンテキストの保持
- レート制限による保護
- Docker による簡単なデプロイ
- ヘルスチェックエンドポイント

## 必要条件

- Node.js 20.0.0 以上
- Docker & Docker Compose（Docker デプロイの場合）
- LINE Developers アカウント
- AI プロバイダーの API キー（Anthropic または OpenAI）

## クイックスタート

### 1. LINE チャンネルの作成

1. [LINE Developers Console](https://developers.line.biz/console/) にアクセス
2. 新しいプロバイダーを作成（または既存を選択）
3. 「Messaging API」チャンネルを作成
4. 以下を取得:
   - **Channel Secret**: チャンネル基本設定から
   - **Channel Access Token**: Messaging API 設定から発行

### 2. 環境設定

```bash
# リポジトリをクローン
git clone <repository-url>
cd houkisetsu

# 環境変数ファイルを作成
cp .env.example .env

# .env を編集して必要な値を設定
```

### 3. Docker でデプロイ

```bash
# コンテナをビルドして起動
docker compose up -d

# ログを確認
docker compose logs -f line-bridge
```

### 4. Webhook URL を設定

LINE Developers Console で Webhook URL を設定:

```
https://your-domain.com/webhook
```

> **注意**: LINE Webhook は HTTPS が必須です。開発時は [ngrok](https://ngrok.com/) や [localtunnel](https://localtunnel.github.io/www/) を使用できます。

### ローカル開発（トンネル使用）

```bash
# 依存関係をインストール
npm install

# 開発サーバーを起動
npm run dev

# 別のターミナルでトンネルを起動
npm run tunnel
```

## 設定

### 環境変数

| 変数名 | 必須 | 説明 |
|--------|------|------|
| `LINE_CHANNEL_ACCESS_TOKEN` | はい | LINE チャンネルアクセストークン |
| `LINE_CHANNEL_SECRET` | はい | LINE チャンネルシークレット |
| `OPENCLAW_GATEWAY_URL` | いいえ | OpenClaw ゲートウェイ URL (デフォルト: http://openclaw-gateway:18789) |
| `OPENCLAW_GATEWAY_TOKEN` | いいえ | ゲートウェイ認証トークン |
| `ANTHROPIC_API_KEY` | はい* | Anthropic API キー |
| `OPENAI_API_KEY` | いいえ | OpenAI API キー |
| `PORT` | いいえ | サーバーポート (デフォルト: 3000) |
| `LOG_LEVEL` | いいえ | ログレベル (デフォルト: info) |

*少なくとも1つの AI プロバイダーの API キーが必要です。

## 使い方

### ユーザーコマンド

LINE ボットで使用できるコマンド:

- **ヘルプ** - 使い方を表示
- **リセット** - 会話履歴をクリア
- **/help** - 使い方を表示（英語）
- **/clear** - 会話履歴をクリア（英語）

### API エンドポイント

| エンドポイント | メソッド | 説明 |
|----------------|----------|------|
| `/webhook` | POST | LINE Webhook エンドポイント |
| `/health` | GET | ヘルスチェック |

## アーキテクチャ

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   LINE App  │────▶│  LINE Bridge     │────▶│ OpenClaw Gateway│
│             │◀────│  (This Service)  │◀────│                 │
└─────────────┘     └──────────────────┘     └─────────────────┘
                            │                        │
                            │                        ▼
                            │                 ┌─────────────┐
                            │                 │ AI Provider │
                            │                 │ (Claude/GPT)│
                            │                 └─────────────┘
                            │
                            ▼
                    ┌──────────────┐
                    │ Conversation │
                    │   Storage    │
                    └──────────────┘
```

## 本番環境への推奨事項

1. **HTTPS を使用**: LINE Webhook は HTTPS が必須
2. **リバースプロキシ**: Nginx や Caddy を使用
3. **永続ストレージ**: Redis やデータベースで会話を保存
4. **モニタリング**: Prometheus/Grafana でメトリクスを監視
5. **ログ管理**: ELK スタックや CloudWatch でログを集約

## トラブルシューティング

### Webhook が動作しない

1. Webhook URL が HTTPS であることを確認
2. LINE Developers Console で「検証」ボタンをクリック
3. サーバーログでエラーを確認

### 署名検証エラー

- `LINE_CHANNEL_SECRET` が正しいか確認
- リクエストボディが改変されていないか確認

### OpenClaw に接続できない

- `OPENCLAW_GATEWAY_URL` を確認
- Docker ネットワークの設定を確認
- OpenClaw コンテナが起動しているか確認

## ライセンス

MIT License

## 関連リンク

- [OpenClaw GitHub](https://github.com/openclaw/openclaw)
- [LINE Messaging API ドキュメント](https://developers.line.biz/ja/docs/messaging-api/)
- [LINE Developers Console](https://developers.line.biz/console/)
