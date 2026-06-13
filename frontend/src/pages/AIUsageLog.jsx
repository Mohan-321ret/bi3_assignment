import React, { useEffect, useState } from 'react';
import { Cpu, Shield, CheckCircle, AlertCircle, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import Header from '../components/Header';
import { analyticsAPI } from '../api/client';

export default function AIUsageLog() {
  const [logs, setLogs] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState({});

  const loadLogs = async () => {
    setLoading(true);
    try {
      const data = await analyticsAPI.getAILog({ page, limit: 15 });
      setLogs(data.data || []);
      setPagination({ total: data.total, pages: data.pages });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadLogs(); }, [page]);

  const toggle = (id) => setExpanded(prev => ({ ...prev, [id]: !prev[id] }));

  const parseJSON = (str) => {
    try { return JSON.stringify(JSON.parse(str), null, 2); }
    catch { return str; }
  };

  return (
    <div className="flex-1 flex flex-col">
      <Header title="AI Usage Log" subtitle="Transparent AI processing log with verification notes" />

      <div className="flex-1 p-6 space-y-6 overflow-y-auto">
        {/* Info card */}
        <div className="card border-l-4 border-l-primary-400 bg-primary-50">
          <div className="flex items-start gap-3">
            <Shield size={20} className="text-primary-500 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-primary-700">Responsible AI Transparency</h3>
              <p className="text-sm text-primary-600 mt-1">
                Every AI inference is logged with the exact prompt used, AI output, verification notes,
                and any corrections made. This demonstrates responsible AI usage with full traceability.
              </p>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="card text-center">
            <p className="text-2xl font-bold text-slate-800">{pagination.total}</p>
            <p className="text-xs text-slate-400 mt-1">Total AI Inferences</p>
          </div>
          <div className="card text-center">
            <p className="text-2xl font-bold text-emerald-600">
              {logs.filter(l => !l.corrections_made || l.corrections_made === '').length}
            </p>
            <p className="text-xs text-slate-400 mt-1">Passed Validation</p>
          </div>
          <div className="card text-center">
            <p className="text-2xl font-bold text-amber-600">
              {logs.filter(l => l.corrections_made && l.corrections_made !== '').length}
            </p>
            <p className="text-xs text-slate-400 mt-1">Required Corrections</p>
          </div>
        </div>

        {/* Log table */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <Cpu size={18} className="text-primary-500" />
              AI Inference Log
            </h3>
            <p className="text-xs text-slate-400">{pagination.total} total entries</p>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => <div key={i} className="skeleton h-16 rounded-xl" />)}
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <Cpu size={32} className="mx-auto mb-2 text-slate-300" />
              <p>No AI logs yet. Upload feedback data to see AI processing logs.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {logs.map((log) => (
                <div key={log.id} className="border border-slate-100 rounded-xl overflow-hidden">
                  {/* Summary row */}
                  <button
                    className="w-full flex items-center gap-3 px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors text-left"
                    onClick={() => toggle(log.id)}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-mono text-slate-400">{log.feedback_id?.substring(0, 8)}...</span>
                        {log.corrections_made ? (
                          <span className="badge bg-amber-50 text-amber-600 text-xs">
                            <AlertCircle size={10} /> Corrected
                          </span>
                        ) : (
                          <span className="badge bg-emerald-50 text-emerald-600 text-xs">
                            <CheckCircle size={10} /> Passed
                          </span>
                        )}
                        {log.sentiment && (
                          <span className={`badge text-xs ${log.sentiment === 'Positive' ? 'bg-emerald-50 text-emerald-600' : log.sentiment === 'Negative' ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-500'}`}>
                            {log.sentiment}
                          </span>
                        )}
                        {log.category && (
                          <span className="badge bg-blue-50 text-blue-600 text-xs">{log.category}</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate">{log.feedback_text}</p>
                    </div>
                    <div className="text-xs text-slate-400 whitespace-nowrap mr-2">{log.created_at?.split('T')[0]}</div>
                    <ChevronDown size={14} className={`text-slate-400 transition-transform ${expanded[log.id] ? 'rotate-180' : ''}`} />
                  </button>

                  {/* Expanded details */}
                  {expanded[log.id] && (
                    <div className="px-4 py-4 space-y-4 bg-white border-t border-slate-100">
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {/* Prompt */}
                        <div>
                          <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Prompt Used</p>
                          <pre className="text-xs bg-slate-50 rounded-xl p-3 overflow-x-auto whitespace-pre-wrap text-slate-600 border border-slate-100 max-h-40 overflow-y-auto">
                            {log.prompt_used}
                          </pre>
                        </div>

                        {/* AI Output */}
                        <div>
                          <p className="text-xs font-semibold text-slate-500 uppercase mb-1">AI Output (JSON)</p>
                          <pre className="text-xs bg-slate-900 text-emerald-400 rounded-xl p-3 overflow-x-auto whitespace-pre-wrap max-h-40 overflow-y-auto">
                            {parseJSON(log.ai_output)}
                          </pre>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Verification */}
                        <div className="bg-blue-50 rounded-xl p-3">
                          <p className="text-xs font-semibold text-blue-600 mb-1">Verification Notes</p>
                          <p className="text-xs text-blue-700">{log.verification_notes || 'No notes'}</p>
                        </div>

                        {/* Corrections */}
                        <div className={`rounded-xl p-3 ${log.corrections_made ? 'bg-amber-50' : 'bg-emerald-50'}`}>
                          <p className={`text-xs font-semibold mb-1 ${log.corrections_made ? 'text-amber-600' : 'text-emerald-600'}`}>
                            Corrections Made
                          </p>
                          <p className={`text-xs ${log.corrections_made ? 'text-amber-700' : 'text-emerald-700'}`}>
                            {log.corrections_made || 'None — AI output was valid'}
                          </p>
                        </div>
                      </div>

                      {log.tokens_used > 0 && (
                        <p className="text-xs text-slate-400">Tokens used: {log.tokens_used} | Model: {log.model_used}</p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-100">
              <p className="text-xs text-slate-400">Page {page} of {pagination.pages}</p>
              <div className="flex gap-2">
                <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="btn-secondary py-1.5 px-3 text-sm disabled:opacity-40 flex items-center gap-1">
                  <ChevronLeft size={14} /> Prev
                </button>
                <button disabled={page === pagination.pages} onClick={() => setPage(p => p + 1)} className="btn-secondary py-1.5 px-3 text-sm disabled:opacity-40 flex items-center gap-1">
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
