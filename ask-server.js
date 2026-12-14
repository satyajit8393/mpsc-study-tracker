// "Get an answer" fallback for when the student has no Claude API key set:
// proxies to a local Ollama instance (http://localhost:11434) running on
// this PC, so answering works for free with no API key at all, from any
// device on the same Wi-Fi. Mirrored onto the shared HTTPS server the same
// way as /api/sync, for the iPhone PWA (mixed-content blocks plain HTTP).
//
//   POST /api/ask   body: { question, context? } -> { answer } | { error }
import { registerHttpsRoute, ensureHttpsMirrorStarted } from './lan-https-mirror.js';

const isLoopback = (a = '') => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
const OLLAMA_URL = 'http://localhost:11434/api/chat';

/** @param {{ model?: string, allowLan?: boolean, httpsPort?: number }} o */
export function askPlugin({ model = 'llama3.2:latest', allowLan = false, httpsPort = 8443 } = {}) {
  const handler = (req, res) => {
    if (allowLan) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    } else if (!isLoopback(req.socket.remoteAddress)) {
      res.statusCode = 403;
      res.end(JSON.stringify({ error: 'Ask can only be used from this computer.' }));
      return;
    }
    if (req.method === 'OPTIONS') return res.end();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.end(JSON.stringify({ error: 'Method not allowed' }));
      return;
    }

    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', async () => {
      try {
        const { question, context } = JSON.parse(Buffer.concat(chunks).toString('utf-8') || '{}');
        if (!question || !question.trim()) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: 'No question given' }));
          return;
        }
        const system = 'You are a focused study assistant for a student preparing for the MPSC (Maharashtra Public Service Commission) Rajyaseva exam. Answer the question directly and concisely, in exam-ready terms.'
        const userContent = context
          ? `Question: ${question}\n\nFor reference, here are similar questions found in the student's stored past MPSC prelims/mains papers:\n${context}\n\nAnswer the question directly.`
          : `Question: ${question}\n\n(No matching question was found in the student's stored past MPSC prelims/mains papers.) Answer it directly.`

        const r = await fetch(OLLAMA_URL, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            model,
            stream: false,
            messages: [
              { role: 'system', content: system },
              { role: 'user', content: userContent },
            ],
          }),
          signal: AbortSignal.timeout(120000),
        })
        if (!r.ok) {
          res.statusCode = 502;
          res.end(JSON.stringify({ error: `Ollama request failed (${r.status})` }));
          return;
        }
        const data = await r.json();
        res.end(JSON.stringify({ answer: data?.message?.content || '(empty response)' }));
      } catch (e) {
        res.statusCode = 502;
        res.end(JSON.stringify({
          error: e?.name === 'TimeoutError'
            ? 'Ollama took too long to respond.'
            : `Could not reach Ollama on this PC -- is it running? (${e?.message || e})`,
        }));
      }
    });
  };

  return {
    name: 'app-ask',
    configureServer(server) {
      server.middlewares.use('/api/ask', handler);
      registerHttpsRoute('/api/ask', handler);
      ensureHttpsMirrorStarted(httpsPort);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/ask', handler);
      registerHttpsRoute('/api/ask', handler);
      ensureHttpsMirrorStarted(httpsPort);
    },
  };
}
