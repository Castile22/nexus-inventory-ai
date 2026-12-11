import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { BrainCircuit, X, Send, Sparkles, ChevronDown, ListTree } from 'lucide-react';

interface ChatMessage {
  sender: 'user' | 'assistant';
  text: string;
  /** Full NLQueryResponse - drives the data chips, mini table and action button. */
  nlp?: any;
}

export const NlpAssistantDrawer: React.FC = () => {
  const { isNlpDrawerOpen, setIsNlpDrawerOpen, setActiveTab } = useApp();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [showReasoning, setShowReasoning] = useState<Record<number, boolean>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      sender: 'assistant',
      text: 'Hello! I am your 100% offline AI operations assistant. Ask me about revenue, top sellers, low stock, expiring batches, or how your prices compare to the local market benchmark.'
    }
  ]);

  if (!isNlpDrawerOpen) return null;

  /**
   * The engine (processOfflineNLQuery) answers with
   * { title, summary, dataPoints, tableData, suggestedAction, reasoning,
   *   followUps, clarification } - the drawer used to read
   * `response.answer`/`response.data`, which do not exist, so every single
   * reply rendered as an empty bubble.
   */
  const handleSend = async (textToSend?: string) => {
    const q = textToSend || query;
    if (!q.trim()) return;

    // Snapshot the transcript BEFORE appending this turn, so the engine sees
    // the prior conversation and can resolve "yung pangalawa?" against the
    // table from the previous answer.
    const history = messages.slice(-6).map(m => ({ sender: m.sender, text: m.text, nlp: m.nlp }));

    setMessages(prev => [...prev, { sender: 'user', text: q }]);
    setQuery('');
    setLoading(true);

    try {
      const response = await api.askNlp(q, history);
      const text = [response.title, response.summary].filter(Boolean).join('\n')
        || 'I could not derive an answer from the local tables.';
      setMessages(prev => [...prev, { sender: 'assistant', text, nlp: response }]);
    } catch {
      setMessages(prev => [...prev, { sender: 'assistant', text: 'I could not process that offline. Try asking about revenue, top products, low stock, or market pricing.' }]);
    } finally {
      setLoading(false);
    }
  };

  /** Suggested actions jump straight to the matching view. */
  const runAction = (action?: { actionType: string; payload?: any }) => {
    if (!action) return;
    const nav: Record<string, string> = {
      NAVIGATE_ANALYTICS: 'analytics',
      NAVIGATE_PURCHASING: 'purchasing',
      NAVIGATE_INVENTORY: 'inventory',
      OPEN_PRODUCT_MODAL: 'inventory'
    };
    const tab = nav[action.actionType];
    if (tab) {
      setActiveTab(tab);
      setIsNlpDrawerOpen(false);
    }
  };

  const suggestions = [
    'Magkano ang latte sa market?',
    'Overpriced ba ako sa drill?',
    'Ano ang top selling?',
    'Which items are low in stock?'
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md bg-slate-900 border-l border-slate-800 h-full flex flex-col shadow-2xl">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-600/20 text-indigo-400 flex items-center justify-center border border-indigo-500/30">
              <BrainCircuit className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <span>Offline NLP Assistant</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-pulse"></span>
              </h3>
              <p className="text-[10px] text-slate-400">Zero-cloud autonomous database intelligence</p>
            </div>
          </div>
          <button onClick={() => setIsNlpDrawerOpen(false)} className="text-slate-400 hover:text-white p-1 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs ${m.sender === 'user' ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-slate-800 text-slate-200 border border-slate-700/80 rounded-bl-none space-y-2'}`}>
                <p className="whitespace-pre-line">{m.text}</p>

                {m.nlp?.dataPoints?.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-700 grid grid-cols-3 gap-1 text-center">
                    {m.nlp.dataPoints.slice(0, 3).map((d: any, i: number) => (
                      <div key={i} className="bg-slate-900/60 rounded-lg p-1.5 border border-slate-800 min-w-0">
                        <p className={`font-bold font-mono text-[11px] truncate ${d.color || 'text-white'}`}>{d.value}</p>
                        <p className="text-[9px] text-slate-400 truncate">{d.label}</p>
                      </div>
                    ))}
                  </div>
                )}

                {m.nlp?.tableData?.rows?.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-700 space-y-1 font-mono text-[10px]">
                    {m.nlp.tableData.rows.slice(0, 5).map((row: any[], i: number) => (
                      <div key={i} className="bg-slate-900/60 p-1.5 rounded-lg border border-slate-800">
                        <div className="flex justify-between gap-2">
                          <span className="truncate font-sans font-semibold text-slate-200">{row[0]}</span>
                          <span className="text-emerald-400 font-bold shrink-0">{row[1]}</span>
                        </div>
                        {row.length > 2 && (
                          <div className="text-slate-400 text-[9px] truncate">
                            {m.nlp.tableData.headers.slice(2).map((h: string, j: number) => `${h}: ${row[j + 2]}`).join(' • ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Reasoning trace - collapsible so the answer stays skimmable
                    while still showing HOW the figure was derived. */}
                {Array.isArray(m.nlp?.reasoning) && m.nlp.reasoning.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-700">
                    <button
                      onClick={() => setShowReasoning(prev => ({ ...prev, [idx]: !prev[idx] }))}
                      className="flex items-center gap-1.5 text-[10px] font-bold text-indigo-300 hover:text-indigo-200"
                    >
                      <ListTree className="w-3 h-3" />
                      <span>How I figured this out</span>
                      <ChevronDown className={`w-3 h-3 transition-transform ${showReasoning[idx] ? 'rotate-180' : ''}`} />
                    </button>
                    {showReasoning[idx] && (
                      <ol className="mt-1.5 space-y-1">
                        {m.nlp.reasoning.map((step: string, j: number) => (
                          <li key={j} className="flex gap-1.5 text-[9px] leading-relaxed text-slate-400">
                            <span className="font-mono text-indigo-400 shrink-0">{j + 1}.</span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}

                {/* Clarifying question: rather than guessing when several
                    products match, offer the concrete choices as chips. */}
                {Array.isArray(m.nlp?.suggestions) && m.nlp.suggestions.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-700">
                    <p className="text-[9px] text-slate-400 font-semibold mb-1 uppercase">Pick one:</p>
                    <div className="flex flex-wrap gap-1">
                      {m.nlp.suggestions.map((s: string, j: number) => (
                        <button
                          key={j}
                          onClick={() => handleSend(s)}
                          className="px-2 py-1 rounded bg-indigo-600/20 hover:bg-indigo-600/40 border border-indigo-500/40 text-indigo-200 text-[10px] transition-colors"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Suggested next questions, so the conversation keeps moving. */}
                {Array.isArray(m.nlp?.followUps) && m.nlp.followUps.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-700">
                    <p className="text-[9px] text-slate-400 font-semibold mb-1 uppercase">Follow up:</p>
                    <div className="flex flex-wrap gap-1">
                      {m.nlp.followUps.map((s: string, j: number) => (
                        <button
                          key={j}
                          onClick={() => handleSend(s)}
                          className="px-2 py-1 rounded bg-slate-900/60 hover:bg-slate-700 border border-slate-700 text-slate-300 text-[10px] transition-colors"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Benchmark provenance: keep the figure honest by showing the
                    dated source rather than implying it is a live quote.  Any
                    intent that surfaces benchmark-derived numbers needs this,
                    not just MARKET_PRICE - a price-position verdict or a pricing
                    recommendation rests on the same stored reference data. */}
                {['MARKET_PRICE', 'PRICE_POSITION', 'PRICING_ADVICE'].includes(m.nlp?.intent) && (
                  <p className="mt-2 text-[9px] text-slate-500 italic border-t border-slate-700 pt-1.5">
                    Offline benchmark reference data - not a live market quote.
                  </p>
                )}

                {m.nlp?.suggestedAction && (
                  <button
                    onClick={() => runAction(m.nlp.suggestedAction)}
                    className="mt-2 w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/40 border border-indigo-500/40 text-indigo-300 text-[10px] font-bold transition-colors"
                  >
                    <Sparkles className="w-3 h-3" /><span>{m.nlp.suggestedAction.label}</span>
                  </button>
                )}
              </div>
            </div>
          ))}

          {/* Three-dot typing indicator while the offline engine works. */}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-indigo-400 italic bg-slate-800/40 p-2 rounded-xl border border-slate-800 w-fit">
              <span className="flex items-center gap-1">
                {[0, 1, 2].map(i => (
                  <span
                    key={i}
                    className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce"
                    style={{ animationDelay: `${i * 120}ms`, animationDuration: '900ms' }}
                  ></span>
                ))}
              </span>
              <span>Analyzing SQLite tables offline...</span>
            </div>
          )}
        </div>

        <div className="p-3 border-t border-slate-800/60 bg-slate-950/40">
          <p className="text-[10px] text-slate-400 font-semibold mb-1 uppercase">Suggested Queries:</p>
          <div className="flex flex-wrap gap-1">
            {suggestions.map((s, idx) => (
              <button key={idx} onClick={() => handleSend(s)} className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-750 text-slate-300 text-[10px] border border-slate-700">
                {s}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="p-3 border-t border-slate-800 bg-slate-950 flex items-center gap-2">
          <input type="text" placeholder="Ask AI anything about your store..." value={query} onChange={e => setQuery(e.target.value)} className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500" />
          <button type="submit" disabled={!query.trim() || loading} className="w-8 h-8 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white flex items-center justify-center">
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
};
