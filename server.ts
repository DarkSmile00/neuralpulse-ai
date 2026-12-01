import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  ChatMessage,
  NEURALPULSE_SYSTEM_INSTRUCTION,
  generateOfflineSpecialistReply,
} from './src/utils/neuralPulseKnowledge.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-4-hydrogen';

interface ChatRequestBody {
  message?: unknown;
  history?: unknown;
}

function sanitizeHistory(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const clean: ChatMessage[] = [];
  for (const item of raw.slice(-12)) {
    if (
      item &&
      typeof item === 'object' &&
      ('role' in item) &&
      ('text' in item) &&
      (item.role === 'user' || item.role === 'model') &&
      typeof item.text === 'string' &&
      item.text.trim().length > 0
    ) {
      clean.push({
        role: item.role,
        text: item.text.trim().slice(0, 2000),
      });
    }
  }
  return clean;
}

async function queryGeminiModels(
  apiKey: string,
  message: string,
  history: ChatMessage[]
): Promise<{ reply: string; model: string }> {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const contents = [
    ...history.map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user' as const,
      parts: [{ text: message }],
    },
  ];

  const modelsToTry = [PRIMARY_MODEL, FALLBACK_MODEL];
  let lastError: unknown = null;

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: NEURALPULSE_SYSTEM_INSTRUCTION,
        },
      });
      const text = response.text?.trim();
      if (text) {
        return { reply: text, model };
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError ?? new Error('Gemini returned empty response');
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/gemini/chat', async (req, res) => {
    const body = (req.body ?? {}) as ChatRequestBody;
    const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';

    if (!rawMessage) {
      res.status(400).json({
        error: 'Message is required.',
      });
      return;
    }

    const message = rawMessage.slice(0, 1500);
    const history = sanitizeHistory(body.history);
    const apiKey = process.env.GEMINI_API_KEY?.trim();

    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
      try {
        const result = await queryGeminiModels(apiKey, message, history);
        res.status(200).json({
          reply: result.reply,
          provider: 'gemini',
          model: result.model,
        });
        return;
      } catch (err) {
        console.warn('[NeuralPulse AI] Gemini upstream unavailable, using offline specialist:', err instanceof Error ? err.message : String(err));
      }
    }

    const offlineReply = generateOfflineSpecialistReply(message, history);
    res.status(200).json({
      reply: offlineReply,
      provider: 'offline-specialist',
      model: 'neuralpulse-specialist-v1',
    });
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`NeuralPulse AI server listening on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
