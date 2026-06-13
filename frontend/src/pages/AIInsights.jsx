import React, { useEffect, useState } from 'react';
import {
  Brain, Lightbulb, TreePine, AlertTriangle, Copy,
  ChevronDown, ChevronRight, RefreshCw, Loader, CheckCircle
} from 'lucide-react';
import Header from '../components/Header';
import AlertBanner from '../components/AlertBanner';
import { analyticsAPI } from '../api/client';

function RootCauseTree({ data }) {
  const [expanded, setExpanded] = useState({});
  const toggle = (key) => setExpanded(prev => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="space-y-4">
      {Object.entries(data).map(([category, causes]) => (
        <div key={category} className="border border-slate-100 rounded-xl overflow-hidden">
          <div className="bg-primary-50 px-4 py-3 font-semibold text-primary-700 text-sm flex items-center gap-2">
            <TreePine size={14} />
            {category}
          </div>
          <div className="p-4 space-y-3">
            {causes.map((cause, i) => (
              <div key={i}>
                <button
                  onClick={() => toggle(`${category}-${i}`)}
                  className="flex items-center gap-2 w-full text-left text-sm font-medium text-slate-700 hover:text-primary-600 transition-colors"
                >
                  {expanded[`${category}-${i}`] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  <span className="w-2 h-2 rounded-full bg-primary-400 flex-shrink-0" />
                  {cause.cause}
                </button>
                {expanded[`${category}-${i}`] && (
                  <div className="ml-6 mt-2 space-y-1">
                    {cause.subCauses.map((sub, j) => (
                      <div key={j} className="flex items-center gap-2 text-xs text-slate-500 py-1 pl-3 border-l-2 border-primary-100">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-300 flex-shrink-0" />
                        {sub}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function DuplicateIntelligence({ data }) {
  if (!data) return null;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-purple-50 rounded-xl p-4 text-center">
          <p className="text-3xl font-bold text-purple-600">{data.totalDuplicatesRemoved}</p>
          <p className="text-xs text-purple-500 mt-1">Total Duplicates Removed</p>
        </div>
        <div className="bg-sky-50 rounded-xl p-4 text-center">
          <p className="text-3xl font-bold text-sky-600">{data.batchBreakdown?.length || 0}</p>
          <p className="text-xs text-sky-500 mt-1">Upload Batches Analyzed</p>
        </div>
      </div>
      {data.clusterSummary?.map((cluster, i) => (
        <div key={i} className="flex items-center justify-between bg-slate-50 rounded-xl px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-700">{cluster.cluster}</p>
            <p className="text-xs text-slate-400">{cluster.description}</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold text-slate-800">{cluster.count}</p>
            <p className="text-xs text-slate-400">detected</p>
          </div>
        </div>
      ))}
      {data.batchBreakdown?.slice(0, 5).map((batch, i) => (
        <div key={i} className="flex items-center gap-3 text-xs text-slate-500">
          <div className="flex-1 min-w-0">
            <p className="font-medium text-slate-700 truncate">{batch.filename}</p>
            <p>{batch.date?.split('T')[0]}</p>
          </div>
          <div className="text-right">
            <p className="font-semibold text-slate-700">{batch.duplicates} dups</p>
            <p>{batch.rate}% rate</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AIInsights() {
  const [insights, setInsights] = useState(null);
  const [rootCauses, setRootCauses] = useState(null);
  const [duplicates, setDuplicates] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('insights');

  const loadData = async () => {
    setLoading(true);
    try {
      const [ins, rc, dup, al] = await Promise.all([
        analyticsAPI.getInsights(),
        analyticsAPI.getRootCauses(),
        analyticsAPI.getDuplicates(),
        analyticsAPI.getAlerts(),
      ]);
      setInsights(ins);
      setRootCauses(rc);
      setDuplicates(dup);
      setAlerts(al || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const handleDismiss = async (id) => {
    await analyticsAPI.markAlertRead(id);
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, is_read: 1 } : a));
  };

  const tabs = [
    { id: 'insights', label: 'Executive Insights', icon: Brain },
    { id: 'rootcause', label: 'Root Cause Analysis', icon: TreePine },
    { id: 'duplicates', label: 'Duplicate Intelligence', icon: Copy },
    { id: 'alerts', label: 'Smart Alerts', icon: AlertTriangle },
  ];

  return (
    <div className="flex-1 flex flex-col">
      <Header title="AI Insights" subtitle="AI-generated executive insights and intelligent analysis" onRefresh={loadData} />

      <div className="flex-1 p-6 overflow-y-auto space-y-6">
        {/* Tab navigation */}
        <div className="flex gap-2 bg-slate-100 rounded-xl p-1 w-fit">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`tab-button flex items-center gap-2 ${activeTab === id ? 'active' : ''}`}
            >
              <Icon size={14} />
              <span className="hidden md:inline">{label}</span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="card flex items-center justify-center h-64">
            <div className="text-center">
              <Loader size={32} className="text-primary-400 animate-spin mx-auto mb-3" />
              <p className="text-slate-500">Generating AI insights...</p>
            </div>
          </div>
        ) : (
          <>
            {/* Executive Insights */}
            {activeTab === 'insights' && insights && (
              <div className="space-y-6 animate-fade-in">
                {/* Executive Summary */}
                <div className="card border-l-4 border-l-primary-400">
                  <div className="flex items-center gap-2 mb-3">
                    <Brain size={18} className="text-primary-500" />
                    <h3 className="font-bold text-slate-800">Executive Summary</h3>
                    <span className="badge bg-primary-50 text-primary-600 ml-auto">AI Generated</span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">{insights.executive_summary}</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Key Findings */}
                  <div className="card">
                    <div className="flex items-center gap-2 mb-4">
                      <Lightbulb size={18} className="text-amber-500" />
                      <h3 className="font-bold text-slate-800">Key Findings</h3>
                    </div>
                    <div className="space-y-3">
                      {(insights.key_findings || []).map((finding, i) => (
                        <div key={i} className="flex gap-3 items-start">
                          <div className="w-6 h-6 rounded-lg bg-amber-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <span className="text-xs font-bold text-amber-600">{i + 1}</span>
                          </div>
                          <p className="text-sm text-slate-600 leading-relaxed">{finding}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Recommendations */}
                  <div className="card">
                    <div className="flex items-center gap-2 mb-4">
                      <CheckCircle size={18} className="text-emerald-500" />
                      <h3 className="font-bold text-slate-800">Recommendations</h3>
                    </div>
                    <div className="space-y-3">
                      {(insights.recommendations || []).map((rec, i) => (
                        <div key={i} className="flex gap-3 items-start">
                          <div className="w-6 h-6 rounded-lg bg-emerald-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <span className="text-xs font-bold text-emerald-600">{i + 1}</span>
                          </div>
                          <p className="text-sm text-slate-600 leading-relaxed">{rec}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Root Cause Analysis */}
            {activeTab === 'rootcause' && (
              <div className="card animate-fade-in">
                <div className="flex items-center gap-2 mb-4">
                  <TreePine size={18} className="text-emerald-500" />
                  <h3 className="font-bold text-slate-800">Root Cause Analysis Hierarchy</h3>
                </div>
                <p className="text-sm text-slate-400 mb-4">Click on a root cause to expand sub-causes</p>
                {rootCauses && <RootCauseTree data={rootCauses} />}
              </div>
            )}

            {/* Duplicate Intelligence */}
            {activeTab === 'duplicates' && (
              <div className="card animate-fade-in">
                <div className="flex items-center gap-2 mb-4">
                  <Copy size={18} className="text-purple-500" />
                  <h3 className="font-bold text-slate-800">Duplicate Intelligence Report</h3>
                </div>
                <DuplicateIntelligence data={duplicates} />
              </div>
            )}

            {/* Smart Alerts */}
            {activeTab === 'alerts' && (
              <div className="space-y-4 animate-fade-in">
                <div className="card">
                  <div className="flex items-center gap-2 mb-4">
                    <AlertTriangle size={18} className="text-red-500" />
                    <h3 className="font-bold text-slate-800">Smart Alert Engine</h3>
                    <span className="badge bg-red-50 text-red-500 ml-auto">
                      {alerts.filter(a => !a.is_read).length} unread
                    </span>
                  </div>
                  {alerts.length === 0 ? (
                    <div className="text-center py-8 text-slate-400">
                      <CheckCircle size={32} className="mx-auto mb-2 text-emerald-400" />
                      <p>No alerts. System is operating normally.</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {alerts.map(alert => (
                        <div key={alert.id} className={`rounded-xl border px-4 py-3 transition-all ${alert.is_read ? 'opacity-50 bg-slate-50' : 'bg-white shadow-sm'} ${
                          alert.severity === 'Critical' ? 'border-red-200' :
                          alert.severity === 'High' ? 'border-orange-200' : 'border-blue-200'
                        }`}>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1">
                              <p className="text-sm font-medium text-slate-700">{alert.message}</p>
                              <div className="flex items-center gap-3 mt-1">
                                <span className={`badge text-xs ${alert.severity === 'Critical' ? 'bg-red-50 text-red-600' : alert.severity === 'High' ? 'bg-orange-50 text-orange-600' : 'bg-blue-50 text-blue-600'}`}>
                                  {alert.severity}
                                </span>
                                <span className="text-xs text-slate-400">{alert.created_at?.split('T')[0]}</span>
                                <span className="text-xs text-slate-400">
                                  Value: {typeof alert.current_value === 'number' ? alert.current_value.toFixed(1) : alert.current_value}
                                  {alert.type?.includes('SENTIMENT') || alert.type?.includes('SPIKE') ? '%' : ''}
                                </span>
                              </div>
                            </div>
                            {!alert.is_read && (
                              <button
                                onClick={() => handleDismiss(alert.id)}
                                className="text-xs text-slate-400 hover:text-slate-600 whitespace-nowrap"
                              >
                                Dismiss
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Alert thresholds info */}
                <div className="card">
                  <h4 className="font-semibold text-slate-700 mb-3">Alert Thresholds</h4>
                  <div className="space-y-2 text-sm">
                    {[
                      { condition: 'Negative sentiment > 60%', severity: 'Critical' },
                      { condition: 'Billing complaints > 30%', severity: 'High' },
                      { condition: 'Delivery complaints > 35%', severity: 'High' },
                      { condition: 'Any Critical severity issues detected', severity: 'Critical' },
                    ].map((t, i) => (
                      <div key={i} className="flex items-center justify-between py-2 border-b border-slate-50">
                        <span className="text-slate-600">{t.condition}</span>
                        <span className={`badge ${t.severity === 'Critical' ? 'bg-red-50 text-red-600' : 'bg-orange-50 text-orange-600'}`}>{t.severity}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
