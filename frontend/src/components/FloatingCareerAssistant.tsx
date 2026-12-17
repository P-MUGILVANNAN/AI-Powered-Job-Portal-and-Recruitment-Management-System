import React, { useState, useEffect } from 'react';
import { MessageSquare, X, Send, Trash2, Sparkles, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string;
  suggestedActions?: Array<{ label: string; route: string }>;
}

const SUGGESTED_QUESTIONS = [
  'How can I improve my resume score?',
  'What skills should I learn next?',
  'How do I prepare for technical interviews?',
  'Where can I track my applications?',
];

export const FloatingCareerAssistant: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (open && messages.length === 0) {
      api
        .get('/career-assistant')
        .then((res) => setMessages(res.data.data?.messages || []))
        .catch(() => {});
    }
  }, [open, messages.length]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return;
    const userMsg: ChatMessage = { role: 'user', content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    try {
      const res = await api.post('/career-assistant/message', { message: text });
      setMessages(res.data.data?.messages || []);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Unable to reach Career Assistant right now. Please try again.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = async () => {
    try {
      await api.delete('/career-assistant');
      setMessages([
        {
          role: 'assistant',
          content: 'Conversation cleared. How can I assist your job search today?',
        },
      ]);
    } catch {
      // ignore
    }
  };

  return (
    <>
      <div className="fixed bottom-5 right-5 z-50 group">
        {!open && (
          <span
            role="tooltip"
            className="pointer-events-none hidden lg:block absolute right-full mr-3 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-white shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
          >
            AI Career Assistant
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center bg-secondary hover:bg-secondary-hover text-white shadow-lg transition-colors focus:outline-none focus:ring-2 focus:ring-secondary focus:ring-offset-2"
          aria-label={open ? 'Close AI Career Assistant' : 'Open AI Career Assistant'}
          title="AI Career Assistant"
        >
          {open ? <X className="w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
        </button>
      </div>

      {open && (
        <div className="fixed bottom-24 right-4 sm:right-5 z-50 w-[calc(100vw-2rem)] sm:w-96 bg-white border border-surface-border rounded-2xl shadow-2xl flex flex-col max-h-[calc(100vh-7.5rem)] sm:max-h-[72vh]">
          <div className="flex items-center justify-between px-4 py-3 bg-primary text-white rounded-t-2xl">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-accent" />
              <span className="text-sm font-semibold">AI Career Assistant</span>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={clearChat} title="Clear conversation" className="text-slate-300 hover:text-white">
                <Trash2 className="w-4 h-4" />
              </button>
              <button onClick={() => setOpen(false)} className="text-slate-300 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-surface-bg">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-secondary text-white'
                      : 'bg-white border border-surface-border text-text-primary'
                  }`}
                >
                  {m.content}
                </div>
                {m.suggestedActions && m.suggestedActions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {m.suggestedActions.map((act, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          setOpen(false);
                          navigate(act.route);
                        }}
                        className="inline-flex items-center gap-1 text-xs bg-blue-50 text-secondary hover:bg-blue-100 px-2.5 py-1 rounded-full font-medium"
                      >
                        {act.label} <ArrowRight className="w-3 h-3" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="text-xs text-text-secondary italic">AI Career Assistant is typing...</div>
            )}
          </div>

          <div className="px-3 py-2 border-t border-surface-border bg-white flex gap-1.5 overflow-x-auto">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                onClick={() => sendMessage(q)}
                className="shrink-0 text-[11px] bg-slate-100 hover:bg-slate-200 text-text-primary px-2.5 py-1 rounded-full"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-3 border-t border-surface-border bg-white rounded-b-2xl flex gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about resumes, jobs, skills..."
              className="flex-1 text-sm border border-surface-border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-secondary"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="bg-secondary hover:bg-secondary-hover text-white p-2 rounded-lg disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
