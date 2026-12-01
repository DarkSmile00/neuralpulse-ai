import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Loader2, MessageSquare, Send, Trash2, X } from 'lucide-react';
import { ChatMessage, QUICK_PROMPTS } from '../utils/neuralPulseKnowledge';

interface AiAssistantDrawerProps {
  isOpen: boolean;
  pendingPrompt: string | null;
  onConsumePendingPrompt: () => void;
  onOpen: () => void;
  onClose: () => void;
}

interface StoredMessage extends ChatMessage {
  id: string;
  provider?: string;
  model?: string;
}

const STORAGE_KEY = 'neuralpulse-ai-chat-v1';

const WELCOME_MESSAGE: StoredMessage = {
  id: 'welcome',
  role: 'model',
  text: 'Welcome to NeuralPulse AI. Ask me how our 18ms anomaly detection works, compare Starter vs Growth pricing, or check Postgres, Snowflake, Stripe, and Slack integrations.',
};

function loadSavedMessages(): StoredMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [WELCOME_MESSAGE];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return [WELCOME_MESSAGE];
    const valid = parsed.filter(
      (m): m is StoredMessage =>
        Boolean(m) &&
        typeof m === 'object' &&
        (m.role === 'user' || m.role === 'model') &&
        typeof m.text === 'string' &&
        typeof m.id === 'string'
    );
    return valid.length > 0 ? valid : [WELCOME_MESSAGE];
  } catch {
    return [WELCOME_MESSAGE];
  }
}

function renderInlineBold(line: string) {
  const segments = line.split(/(\*\*[^*]+\*\*)/g);
  return segments.map((seg, i) => {
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      return (
        <strong key={i} className="font-semibold">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{seg}</span>;
  });
}

function FormattedMessageText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((rawLine, idx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        const bulletMatch = trimmed.match(/^(?:[•*-])\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2">
              <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
              <span className="flex-1">{renderInlineBold(bulletMatch[1])}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

export function AiAssistantDrawer({
  isOpen,
  pendingPrompt,
  onConsumePendingPrompt,
  onOpen,
  onClose,
}: AiAssistantDrawerProps) {
  const [messages, setMessages] = useState<StoredMessage[]>(() => loadSavedMessages());
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const messagesRef = useRef(messages);

  useEffect(() => {
    messagesRef.current = messages;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      window.setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [isOpen, messages.length, isLoading]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const sendMessage = useCallback(async (rawText: string) => {
    const text = rawText.trim();
    if (!text) return;

    setErrorText(null);
    const userMsg: StoredMessage = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text,
    };

    const historyForApi: ChatMessage[] = messagesRef.current
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: historyForApi,
        }),
      });

      const data = (await response.json()) as {
        reply?: string;
        provider?: string;
        model?: string;
        error?: string;
      };

      if (!response.ok || !data.reply) {
        throw new Error(data.error || 'Unable to reach NeuralPulse AI right now.');
      }

      const botMsg: StoredMessage = {
        id: `model-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'model',
        text: data.reply,
        provider: data.provider,
        model: data.model,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Automatically execute section-triggered prompts (e.g., Pricing comparison CTA)
  useEffect(() => {
    if (isOpen && pendingPrompt && !isLoading) {
      const promptToSend = pendingPrompt;
      onConsumePendingPrompt();
      void sendMessage(promptToSend);
    }
  }, [isOpen, pendingPrompt, isLoading, onConsumePendingPrompt, sendMessage]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isLoading || !input.trim()) return;
    void sendMessage(input);
  };

  const handleClearChat = () => {
    setMessages([WELCOME_MESSAGE]);
    setErrorText(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <>
      {/* Floating Launcher Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={onOpen}
          aria-label="Open NeuralPulse AI Assistant"
          className="fixed bottom-5 right-5 z-40 inline-flex h-12 items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-slate-950/95 dark:bg-slate-900/95 px-4 text-sm font-semibold text-white shadow-2xl shadow-black/40 backdrop-blur-md transition-all duration-150 hover:border-emerald-400 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <MessageSquare className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          <span className="whitespace-nowrap">Ask NeuralPulse AI</span>
        </button>
      )}

      {/* Slide-Over Assistant Drawer */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/60"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="NeuralPulse AI Assistant"
            data-testid="ai-assistant-drawer"
            className="flex h-full w-full max-w-md flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090d18] shadow-2xl"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-600 dark:text-emerald-400"
                >
                  <Bot className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-bold text-slate-950 dark:text-white truncate">
                    NeuralPulse AI Assistant
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Product &amp; Telemetry Specialist
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleClearChat}
                  aria-label="Clear chat"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear chat</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close NeuralPulse AI Assistant"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Quick-Prompt Chips */}
            <div className="border-b border-slate-200/80 dark:border-slate-800/80 px-5 py-3 bg-slate-50/70 dark:bg-slate-950/50">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Suggested questions
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isLoading}
                    onClick={() => void sendMessage(prompt)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700/90 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-emerald-500/70 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>

            {/* Conversation History */}
            <div
              data-testid="chat-messages"
              className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
            >
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        isUser
                          ? 'bg-emerald-500 text-slate-950 font-medium rounded-br-sm'
                          : 'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                      }`}
                    >
                      {isUser ? msg.text : <FormattedMessageText text={msg.text} />}
                    </div>
                  </div>
                );
              })}

              {isLoading && (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-500" aria-hidden="true" />
                    <span>Thinking...</span>
                  </div>
                </div>
              )}

              {errorText && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-400"
                >
                  {errorText}
                </div>
              )}

              <div ref={listEndRef} />
            </div>

            {/* Composer Form */}
            <form
              onSubmit={handleSubmit}
              className="border-t border-slate-200 dark:border-slate-800 p-4 bg-white dark:bg-[#090d18]"
            >
              <div className="flex items-center gap-2">
                <label htmlFor="ai-chat-input" className="sr-only">
                  Ask NeuralPulse AI a question
                </label>
                <input
                  ref={inputRef}
                  id="ai-chat-input"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about telemetry, integrations, or pricing..."
                  disabled={isLoading}
                  className="min-h-11 flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-950 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={isLoading || !input.trim()}
                  aria-label="Send message"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors disabled:opacity-45 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}
    </>
  );
}
