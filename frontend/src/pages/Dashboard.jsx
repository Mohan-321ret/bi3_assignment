import React, { useEffect, useState } from 'react';
import {
  MessageSquare, ThumbsUp, ThumbsDown, Minus, AlertOctagon,
  Copy, TrendingUp, TrendingDown, RefreshCw, Zap, Upload
} from 'lucide-react';
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, LineChart, Line, Legend
} from 'recharts';
import StatCard from '../components/StatCard';
import AlertBanner from '../components/AlertBanner';
import { analyticsAPI } from '../api/client';
import Header from '../components/Header';

const SENTIMENT_COLORS = { Positive: '#34d399', Negative: '#f87171', Neutral: '#94a3b8' };
const CATEGORY_COLORS = ['#60a5fa', '#f87171', '#fbbf24', '#34d399', '#a78bfa'];
const SEVERITY_COLORS = { Critical: '#ef4444', High: '#f97316', Medium: '#eab308', Low: '#22c55e' };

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

export default function Dashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('daily');
  const [viewMode, setViewMode] = useState('latest'); // 'latest' | 'all'
  const [latestBatch, setLatestBatch] = useState(null);

  const loadData = async (mode = viewMode) => {
    setLoading(true);
    try {
      // First fetch without filter to get latestBatch info
      const allData = await analyticsAPI.getAnalytics();
      const lb = allData.latestBatch;
      setLatestBatch(lb);

      // Then fetch with filter if in latest mode
      const params = mode === 'latest' && lb ? { batchId: lb.id } : {};
      const [a, al] = await Promise.all([
        mode === 'latest' && lb ? analyticsAPI.getAnalytics({ batchId: lb.id }) : Promise.resolve(allData),
        analyticsAPI.getAlerts(),
      ]);
      setAnalytics(a);
      setAlerts(al || []);
    } catch (err) {
      console.error('Dashboard load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(viewMode); }, [viewMode]);

  const handleDismissAlert = async (id) => {
    await analyticsAPI.markAlertRead(id);
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, is_read: 1 } : a));
  };

  const unreadAlerts = alerts.filter(a => !a.is_read);

  if (loading) {
    return (
      <div className="flex-1 flex flex-col">
        <Header title="Dashboard" subtitle="AI-Powered Customer Complaint Analytics" alertCount={0} onRefresh={loadData} />
        <div className="flex-1 p-6 space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="skeleton h-32 rounded-2xl" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="skeleton h-72 rounded-2xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const summary = analytics?.summary || {};
  const charts = analytics?.charts || {};
  const trends = analytics?.trends || {};

  const sentimentData = charts.sentiment?.length
    ? charts.sentiment
    : [{ sentiment: 'Positive', count: 0 }, { sentiment: 'Negative', count: 0 }, { sentiment: 'Neutral', count: 0 }];

  const categoryData = charts.category?.length
    ? charts.category
    : [{ category: 'Billing', count: 0 }, { category: 'Delivery', count: 0 }];

  const severityData = ['Critical', 'High', 'Medium', 'Low'].map(s => ({
    name: s,
    value: charts.severity?.find(x => x.severity === s)?.count || 0,
    color: SEVERITY_COLORS[s],
  }));

  const trendData = (activeTab === 'daily' ? trends.daily : trends.weekly) || [];
  const periodLabel = activeTab === 'daily' ? 'date' : 'week';

  // Calculate trend change for delivery
  const deliveryTrend = trendData.length >= 2
    ? ((trendData[trendData.length-1]?.delivery || 0) - (trendData[trendData.length-2]?.delivery || 0))
    : 0;
  const billingTrend = trendData.length >= 2
    ? ((trendData[trendData.length-1]?.billing || 0) - (trendData[trendData.length-2]?.billing || 0))
    : 0;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <Header
        title="Dashboard"
        subtitle="AI-Powered Customer Complaint Analytics & Insights"
        alertCount={unreadAlerts.length}
        onRefresh={() => loadData(viewMode)}
      />

      <div className="flex-1 p-6 space-y-6 overflow-y-auto">
        {/* View Mode Toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 bg-slate-100 rounded-xl p-1">
            {['latest', 'all'].map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                  viewMode === mode
                    ? 'bg-white text-primary-600 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {mode === 'latest' ? '📂 Latest Upload' : '📊 All Time'}
              </button>
            ))}
          </div>
          {viewMode === 'latest' && latestBatch && (
            <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
              <Upload size={12} className="text-primary-400" />
              <span>Showing: <span className="font-semibold text-slate-600">{latestBatch.filename}</span></span>
              <span className="text-slate-300">·</span>
              <span>{latestBatch.processed_rows} rows processed</span>
            </div>
          )}
        </div>
        {/* Smart Alerts */}
        {unreadAlerts.length > 0 && (
          <AlertBanner alerts={alerts} onDismiss={handleDismissAlert} />
        )}

        {/* Top Stats */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          <StatCard
            title="Total Processed"
            value={summary.total || 0}
            icon={MessageSquare}
            color="blue"
            subtitle="All feedback"
          />
          <StatCard
            title="Positive"
            value={summary.positive || 0}
            icon={ThumbsUp}
            color="green"
            subtitle={`${summary.total ? ((summary.positive/summary.total)*100).toFixed(1) : 0}% of total`}
          />
          <StatCard
            title="Negative"
            value={summary.negative || 0}
            icon={ThumbsDown}
            color="red"
            subtitle={`${summary.total ? ((summary.negative/summary.total)*100).toFixed(1) : 0}% of total`}
          />
          <StatCard
            title="Neutral"
            value={summary.neutral || 0}
            icon={Minus}
            color="sky"
            subtitle={`${summary.total ? ((summary.neutral/summary.total)*100).toFixed(1) : 0}% of total`}
          />
          <StatCard
            title="Critical Issues"
            value={summary.critical || 0}
            icon={AlertOctagon}
            color="red"
            subtitle="Needs immediate action"
          />
          <StatCard
            title="Duplicates Removed"
            value={summary.duplicatesRemoved || 0}
            icon={Copy}
            color="purple"
            subtitle={viewMode === 'latest' ? 'In this upload' : 'All time total'}
          />
        </div>

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Sentiment Pie */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-800">Sentiment Distribution</h3>
                <p className="text-xs text-slate-400">Overall feedback sentiment analysis</p>
              </div>
              <span className="badge bg-primary-50 text-primary-600">Pie Chart</span>
            </div>
            <div className="chart-container flex items-center justify-center">
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={sentimentData}
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    innerRadius={50}
                    dataKey="count"
                    nameKey="sentiment"
                    paddingAngle={3}
                    label={({ sentiment, percent }) => `${sentiment} ${(percent*100).toFixed(1)}%`}
                    labelLine={false}
                  >
                    {sentimentData.map((entry, i) => (
                      <Cell key={i} fill={SENTIMENT_COLORS[entry.sentiment] || '#94a3b8'} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-4 mt-2">
              {sentimentData.map((s) => (
                <div key={s.sentiment} className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full" style={{ background: SENTIMENT_COLORS[s.sentiment] }} />
                  <span className="text-xs text-slate-600">{s.sentiment}: {s.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Category Bar */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-800">Complaint Categories</h3>
                <p className="text-xs text-slate-400">Breakdown by issue type</p>
              </div>
              <span className="badge bg-primary-50 text-primary-600">Bar Chart</span>
            </div>
            <div className="chart-container">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={categoryData} margin={{ left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" radius={[6,6,0,0]}>
                    {categoryData.map((_, i) => (
                      <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Severity Donut */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-800">Severity Distribution</h3>
                <p className="text-xs text-slate-400">Issue impact levels</p>
              </div>
            </div>
            <div className="chart-container flex items-center">
              <ResponsiveContainer width="60%" height={230}>
                <PieChart>
                  <Pie data={severityData} cx="50%" cy="50%" outerRadius={90} innerRadius={45} dataKey="value" paddingAngle={3}>
                    {severityData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-3">
                {severityData.map(s => (
                  <div key={s.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ background: s.color }} />
                      <span className="text-sm text-slate-600 font-medium">{s.name}</span>
                    </div>
                    <span className="text-sm font-bold text-slate-800">{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Source Distribution */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-800">Source-wise Analysis</h3>
                <p className="text-xs text-slate-400">Complaints by channel</p>
              </div>
            </div>
            <div className="chart-container">
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={charts.source || []} layout="vertical" margin={{ left: 40, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="source" tick={{ fontSize: 10 }} width={90} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" fill="#60a5fa" radius={[0,6,6,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Trend Analysis - Killer Feature #1 */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <TrendingUp size={18} className="text-primary-500" />
                Trend Analysis
              </h3>
              <p className="text-xs text-slate-400">Are customer complaints getting better or worse?</p>
            </div>
            <div className="flex items-center gap-2">
              {deliveryTrend !== 0 && (
                <span className={`badge ${deliveryTrend > 0 ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
                  {deliveryTrend > 0 ? '↑' : '↓'} Delivery {Math.abs(deliveryTrend)} vs prev
                </span>
              )}
              {billingTrend !== 0 && (
                <span className={`badge ${billingTrend > 0 ? 'bg-orange-50 text-orange-600' : 'bg-green-50 text-green-600'}`}>
                  {billingTrend > 0 ? '↑' : '↓'} Billing {Math.abs(billingTrend)} vs prev
                </span>
              )}
              <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
                {['daily', 'weekly'].map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`tab-button capitalize text-xs px-3 py-1 ${activeTab === tab ? 'active' : ''}`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={trendData} margin={{ left: -20, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey={periodLabel} tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                <Line type="monotone" dataKey="total" stroke="#60a5fa" strokeWidth={2.5} dot={false} name="Total" />
                <Line type="monotone" dataKey="negative" stroke="#f87171" strokeWidth={2} dot={false} name="Negative" strokeDasharray="5 5" />
                <Line type="monotone" dataKey="delivery" stroke="#fbbf24" strokeWidth={2} dot={false} name="Delivery" />
                <Line type="monotone" dataKey="billing" stroke="#a78bfa" strokeWidth={2} dot={false} name="Billing" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Ratings */}
        {charts.rating?.length > 0 && (
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-800">Ratings Distribution</h3>
                <p className="text-xs text-slate-400">1-5 Star breakdown</p>
              </div>
            </div>
            <div className="chart-container">
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={charts.rating} margin={{ left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="star" tickFormatter={(v) => `★${v}`} tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" radius={[6,6,0,0]}>
                    {(charts.rating || []).map((entry, i) => (
                      <Cell key={i} fill={entry.star >= 4 ? '#34d399' : entry.star <= 2 ? '#f87171' : '#fbbf24'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Empty state */}
        {summary.total === 0 && (
          <div className="card text-center py-16">
            <div className="w-20 h-20 bg-primary-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Zap size={36} className="text-primary-400" />
            </div>
            <h3 className="text-xl font-bold text-slate-700 mb-2">No Feedback Data Yet</h3>
            <p className="text-slate-400 mb-6 max-w-sm mx-auto">
              Upload a CSV file with customer feedback to start seeing AI-powered analytics and insights.
            </p>
            <a href="/upload" className="btn-primary inline-flex items-center gap-2">
              Upload First Dataset →
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
