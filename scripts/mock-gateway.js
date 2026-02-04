/**
 * mock-gateway.js
 * 開発用の OpenClaw Gateway モック（port 18789）
 * Docker 無し・API キー無しで LINE Integration のメッセージフローをテストできる
 */
import http from 'node:http';

const PORT = 18789;

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  // GET /health
  if (req.method === 'GET' && url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', service: 'mock-gateway' }));
    return;
  }

  // POST /api/chat
  if (req.method === 'POST' && url.pathname === '/api/chat') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      let parsed = {};
      try { parsed = JSON.parse(body); } catch (_) { /* ignore */ }

      const userMessage = parsed.message || '';
      const userId = parsed.context?.user?.id || 'unknown';

      console.log(`[mock-gateway] chat from ${userId}: "${userMessage}"`);

      const mockResponse = {
        response: `[Mock] 受信しました: "${userMessage}" — OpenClaw Gateway は開発モックです。`,
        userId,
      };

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(mockResponse));
    });
    return;
  }

  // それ以外は 404
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found', path: url.pathname }));
});

server.listen(PORT, () => {
  console.log(`[mock-gateway] ポート ${PORT} で開始 (GET /health, POST /api/chat)`);
});
