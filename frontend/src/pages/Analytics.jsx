import React, { useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell, PieChart, Pie, LineChart, Line, Legend
} from 'recharts';
import { Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import Header from '../components/Header';
import { analyticsAPI } from '../api/client';

const SENTIMENT_COLORS = { Positive: '#34d399', Negative: '#f87171', Neutral: '#94a3b8' };
const SEVERITY_COLORS = { Critical: '#ef4444', High: '#f97316', Medium: '#eab308', Low: '#22c55e' };
const CATEGORY_COLORS = ['#60a5fa', '#f87171', '#fbbf24', '#34d399', '#a78bfa'];

const SentimentBadge = ({ s }) => {
  const colors = { Positive: 'bg-emerald-50 text-emerald-600', Negative: 'bg-red-50 text-red-600', Neutral: 'bg-slate-100 text-slate-600' };
  return <span className={`badge ${colors[s] || 'bg-slate-100 text-slate-500'}`}>{s}</span>;
};
const SeverityBadge = ({ s }) => {
  const colors = { Critical: 'bg-red-50 text-red-600', High: 'bg-orange-50 text-orange-600', Medium: 'bg-amber-50 text-amber-700', Low: 'bg-green-50 text-green-600' };
  return <span className={`badge ${colors[s] || 'bg-slate-100 text-slate-500'}`}>{s}</span>;
};

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload?.length) {
    return (
      <div className="bg-white rounded-xl shadow-float border border-slate-100 px-4 py-3">
        {label && <p className="text-xs text-slate-400 mb-1">{label}</p>}
        {payload.map((p, i) => (
          <p key={i} className="text-sm font-semibold" style={{ color: p.color || p.fill }}>
            {p.name}: {p.value}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export default function Analytics() {
  const [analytics, setAnalytics] = useState(null);
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ sentiment: '', category: '', severity: '' });
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });

  const loadAnalytics = async () => {
    try {
      const data = await analyticsAPI.getAnalytics();
      setAnalytics(data);
    } catch (err) {
      console.error(err);
    }
  };

  const loadFeedback = async () => {
    try {
      const data = await analyticsAPI.getFeedback({ ...filters, page, limit: 15 });
      setFeedback(data.data || []);
      setPagination({ total: data.total, pages: data.pages });
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    setLoading(true);
    Promise.all([loadAnalytics(), loadFeedback()]).finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadFeedback(); }, [filters, page]);

  const handleFilterChange = (key, val) => {
    setFilters(prev => ({ ...prev, [key]: val }));
    setPage(1);
  };

  const charts = analytics?.charts || {};

  return (
    <div className="flex-1 flex flex-col">
      <Header title="Analytics" subtitle="Deep-dive into complaint patterns and distributions" onRefresh={loadAnalytics} />

      <div className="flex-1 p-6 space-y-6 overflow-y-auto">
        {/* Charts row */}
        {!loading && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Category Bar */}
            <div className="card">
              <h3 className="font-bold text-slate-800 mb-4">Complaint Categories</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={charts.category || []} margin={{ left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {(charts.category || []).map((_, i) => (
                      <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Sentiment Pie */}
            <div className="card">
              <h3 className="font-bold text-slate-800 mb-4">Sentiment Breakdown</h3>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={charts.sentiment || []}
                    cx="50%" cy="50%"
                    outerRadius={90} innerRadius={45}
                    dataKey="count" nameKey="sentiment"
                    paddingAngle={3}
                    label={({ sentiment, percent }) => `${sentiment} ${(percent * 100).toFixed(0)}%`}
                  >
                    {(charts.sentiment || []).map((entry, i) => (
                      <Cell key={i} fill={SENTIMENT_COLORS[entry.sentiment] || '#94a3b8'} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Severity */}
            <div className="card">
              <h3 className="font-bold text-slate-800 mb-4">Severity Distribution</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={['Critical','High','Medium','Low'].map(s => ({ name: s, count: charts.severity?.find(x=>x.severity===s)?.count || 0 }))} margin={{ left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {['Critical','High','Medium','Low'].map((s, i) => (
                      <Cell key={i} fill={SEVERITY_COLORS[s]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Ratings */}
            <div className="card">
              <h3 className="font-bold text-slate-800 mb-4">Star Ratings Distribution</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={charts.rating || []} margin={{ left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="star" tickFormatter={(v) => `★${v}`} tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {(charts.rating || []).map((entry, i) => (
                      <Cell key={i} fill={entry.star >= 4 ? '#34d399' : entry.star <= 2 ? '#f87171' : '#fbbf24'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Feedback Table */}
        <div className="card">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
            <div>
              <h3 className="font-bold text-slate-800">Feedback Records</h3>
              <p className="text-xs text-slate-400">{pagination.total} total records</p>
            </div>
            {/* Filters */}
            <div className="flex gap-2 flex-wrap">
              <select
                value={filters.sentiment}
                onChange={e => handleFilterChange('sentiment', e.target.value)}
                className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-primary-300"
              >
                <option value="">All Sentiments</option>
                {['Positive', 'Negative', 'Neutral'].map(s => <option key={s}>{s}</option>)}
              </select>
              <select
                value={filters.category}
                onChange={e => handleFilterChange('category', e.target.value)}
                className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-primary-300"
              >
                <option value="">All Categories</option>
                {['Billing', 'App Bug', 'Delivery', 'Staff/Support', 'Other'].map(c => <option key={c}>{c}</option>)}
              </select>
              <select
                value={filters.severity}
                onChange={e => handleFilterChange('severity', e.target.value)}
                className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-primary-300"
              >
                <option value="">All Severities</option>
                {['Critical', 'High', 'Medium', 'Low'].map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100">
                  {['Timestamp', 'Source', 'Rating', 'Feedback', 'Sentiment', 'Category', 'Severity', 'Confidence'].map(h => (
                    <th key={h} className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider py-3 pr-4">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {feedback.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap">{row.timestamp?.split(' ')[0]}</td>
                    <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap">{row.source}</td>
                    <td className="py-3 pr-4 text-xs">{row.rating ? `★${row.rating}` : '—'}</td>
                    <td className="py-3 pr-4 max-w-xs">
                      <p className="text-xs text-slate-700 truncate" title={row.feedback_text}>{row.feedback_text}</p>
                      {row.summary && <p className="text-xs text-slate-400 mt-0.5 truncate italic">{row.summary}</p>}
                    </td>
                    <td className="py-3 pr-4"><SentimentBadge s={row.sentiment} /></td>
                    <td className="py-3 pr-4"><span className="badge bg-blue-50 text-blue-600 text-xs">{row.category}</span></td>
                    <td className="py-3 pr-4"><SeverityBadge s={row.severity} /></td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-1">
                        <div className="w-16 bg-slate-100 rounded-full h-1.5">
                          <div className="bg-primary-400 h-1.5 rounded-full" style={{ width: `${(row.confidence_score || 0) * 100}%` }} />
                        </div>
                        <span className="text-xs text-slate-500">{((row.confidence_score || 0) * 100).toFixed(0)}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
                {feedback.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center py-12 text-slate-400 text-sm">
                      No records found. Upload a CSV file to get started.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-100">
              <p className="text-xs text-slate-400">Page {page} of {pagination.pages}</p>
              <div className="flex gap-2">
                <button
                  disabled={page === 1}
                  onClick={() => setPage(p => p - 1)}
                  className="btn-secondary py-1.5 px-3 text-sm disabled:opacity-40 flex items-center gap-1"
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <button
                  disabled={page === pagination.pages}
                  onClick={() => setPage(p => p + 1)}
                  className="btn-secondary py-1.5 px-3 text-sm disabled:opacity-40 flex items-center gap-1"
                >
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
