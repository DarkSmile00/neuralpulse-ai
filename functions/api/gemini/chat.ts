import {
  ChatMessage,
  NEURALPULSE_SYSTEM_INSTRUCTION,
  generateOfflineSpecialistReply,
} from '../../../src/utils/neuralPulseKnowledge';

interface CloudflareEnv {
  GEMINI_API_KEY?: string;
}

interface PagesFunctionContext {
  request: Request;
  env: CloudflareEnv;
}

interface GeminiRestResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-4-hydrogen';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

function sanitizeHistory(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const clean: ChatMessage[] = [];
  for (const item of raw.slice(-12)) {
    if (
      item &&
      typeof item === 'object' &&
      'role' in item &&
      'text' in item &&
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

async function callGeminiRest(
  apiKey: string,
  model: string,
  message: string,
  history: ChatMessage[]
): Promise<string | null> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = [
    ...history.map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user',
      parts: [{ text: message }],
    },
  ];

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'aistudio-build',
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: NEURALPULSE_SYSTEM_INSTRUCTION }],
      },
      contents,
    }),
  });

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as GeminiRestResponse;
  const text = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? '')
    .join('')
    .trim();

  return text || null;
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  let body: { message?: unknown; history?: unknown } = {};
  try {
    body = (await context.request.json()) as { message?: unknown; history?: unknown };
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON payload.' }), {
      status: 400,
      headers: JSON_HEADERS,
    });
  }

  const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
  if (!rawMessage) {
    return new Response(JSON.stringify({ error: 'Message is required.' }), {
      status: 400,
      headers: JSON_HEADERS,
    });
  }

  const message = rawMessage.slice(0, 1500);
  const history = sanitizeHistory(body.history);
  const apiKey = context.env?.GEMINI_API_KEY?.trim();

  if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
    for (const model of [PRIMARY_MODEL, FALLBACK_MODEL]) {
      try {
        const reply = await callGeminiRest(apiKey, model, message, history);
        if (reply) {
          return new Response(
            JSON.stringify({
              reply,
              provider: 'gemini',
              model,
            }),
            { status: 200, headers: JSON_HEADERS }
          );
        }
      } catch {
        // Continue to fallback model or offline specialist
      }
    }
  }

  const offlineReply = generateOfflineSpecialistReply(message, history);
  return new Response(
    JSON.stringify({
      reply: offlineReply,
      provider: 'offline-specialist',
      model: 'neuralpulse-specialist-v1',
    }),
    { status: 200, headers: JSON_HEADERS }
  );
}
