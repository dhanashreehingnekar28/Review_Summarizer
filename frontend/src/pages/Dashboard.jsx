import React, { useEffect, useState } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  CartesianGrid,
} from 'recharts';
import {
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  MinusCircle,
  HelpCircle,
  TrendingUp,
  Layers,
  AlertTriangle,
  Clock,
  Sparkles,
  Loader2,
  Upload,
} from 'lucide-react';
import { api } from '../api/client';
import EmptyState from '../components/EmptyState';

const SENTIMENT_COLORS = ['#10b981', '#f43f5e', '#94a3b8', '#f59e0b'];

function getDateRange(preset) {
  if (preset === 'all' || preset === 'custom') return { date_from: '', date_to: '' };
  const days = Number(preset);
  const to = new Date();
  const from = new Date();
  from.setDate(to.getDate() - days);
  return {
    date_from: from.toISOString().slice(0, 10),
    date_to: to.toISOString().slice(0, 10),
  };
}

export default function Dashboard({ notify, onNavigate, onNavigateWithFilter, user }) {
  const [stats, setStats] = useState(null);
  const [businesses, setBusinesses] = useState([]);
  const [businessId, setBusinessId] = useState('');
  const [dataType, setDataType] = useState('real');
  const [datePreset, setDatePreset] = useState('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const range =
        datePreset === 'custom'
          ? { date_from: customFrom, date_to: customTo }
          : getDateRange(datePreset);
      const [dash, bizRes] = await Promise.all([
        api.getDashboard({ business_id: businessId, data_type: dataType, ...range }),
        api.listBusinesses(),
      ]);
      setStats(dash);
      setBusinesses(bizRes.businesses || []);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [businessId, dataType, datePreset, customFrom, customTo]);

  const handleRunAll = async () => {
    setRunning(true);
    try {
      await api.runFullAnalysis(businessId || null, false);
      notify('AI analysis (Sentiment, Themes, Summary) completed!');
      await loadData();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setRunning(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading dashboard...
      </div>
    );
  }

  const pieData = stats
    ? [
        { name: 'Positive', value: stats.positive_reviews },
        { name: 'Negative', value: stats.negative_reviews },
        { name: 'Neutral', value: stats.neutral_reviews },
        { name: 'Insufficient Content', value: stats.insufficient_reviews },
      ].filter((d) => d.value > 0)
    : [];

  const themeChartData = (stats?.themes || []).slice(0, 8).map((t) => ({
    name: t.name,
    Total: t.unique_reviews_count,
    Positive: t.positive_count,
    Negative: t.negative_count,
  }));

  const kpis = stats
    ? [
        {
          label: 'Total Uploaded',
          value: stats.total_reviews,
          sub: `${stats.analyzed_reviews} analysed`,
          icon: Upload,
          color: 'text-indigo-600 bg-indigo-50',
          filter: {},
        },
        {
          label: 'Positive Reviews',
          value: stats.positive_reviews,
          icon: ThumbsUp,
          color: 'text-emerald-600 bg-emerald-50',
          filter: { sentiment: 'Positive' },
        },
        {
          label: 'Negative Reviews',
          value: stats.negative_reviews,
          icon: ThumbsDown,
          color: 'text-rose-600 bg-rose-50',
          filter: { sentiment: 'Negative' },
        },
        {
          label: 'Neutral Reviews',
          value: stats.neutral_reviews,
          icon: MinusCircle,
          color: 'text-slate-600 bg-slate-100',
          filter: { sentiment: 'Neutral' },
        },
        {
          label: 'Insufficient Content',
          value: stats.insufficient_reviews,
          icon: HelpCircle,
          color: 'text-amber-600 bg-amber-50',
          filter: { sentiment: 'Insufficient Content' },
        },
        {
          label: 'Overall Positive Rate',
          value: `${stats.overall_sentiment_percentage}%`,
          icon: TrendingUp,
          color: 'text-blue-600 bg-blue-50',
          filter: {},
        },
        {
          label: 'Top Theme',
          value: stats.most_frequent_theme,
          icon: Layers,
          color: 'text-violet-600 bg-violet-50',
          filter: stats.most_frequent_theme !== 'N/A' ? { theme: stats.most_frequent_theme } : {},
        },
        {
          label: 'Pending Approvals',
          value: stats.pending_approvals,
          icon: Clock,
          color: 'text-orange-600 bg-orange-50',
          nav: 'approvals',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Dashboard</h2>
          <p className="text-sm text-slate-500">Analytics from your uploaded customer reviews.</p>
        </div>
        {user?.role === 'admin' && (
          <button
            onClick={handleRunAll}
            disabled={running}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 shadow-xs"
          >
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {running ? 'Analysing...' : 'Run AI Analysis'}
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-wrap items-center gap-3">
        <select
          value={businessId}
          onChange={(e) => setBusinessId(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
        >
          <option value="">All Assigned Businesses</option>
          {businesses.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>

        <select
          value={datePreset}
          onChange={(e) => setDatePreset(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
        >
          <option value="all">All Time</option>
          <option value="7">Last 7 Days</option>
          <option value="30">Last 30 Days</option>
          <option value="90">Last 90 Days</option>
          <option value="custom">Custom Date Range</option>
        </select>

        {user?.role === 'admin' && (
          <select
            value={dataType}
            onChange={(e) => setDataType(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="real">Real Customer Reviews</option>
            <option value="synthetic">Synthetic Sample Data (Testing)</option>
          </select>
        )}

        {datePreset === 'custom' && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        )}
      </div>

      {dataType === 'synthetic' && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-900 font-medium">
          Viewing <strong>Synthetic Sample Data</strong> for testing purposes. These are not real customer reviews.
        </div>
      )}

      {!stats || stats.total_reviews === 0 ? (
        <EmptyState
          title="No Reviews Found"
          description="Upload a CSV/Excel dataset or adjust your business/date filters."
          action={
            user?.role === 'admin' && (
              <button
                onClick={() => onNavigate('upload')}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700"
              >
                Go to Upload Reviews
              </button>
            )
          }
        />
      ) : (
        <>
          {/* Clickable KPI Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {kpis.map((k) => {
              const Icon = k.icon;
              return (
                <button
                  key={k.label}
                  onClick={() => (k.nav ? onNavigate(k.nav) : onNavigateWithFilter(k.filter))}
                  className="text-left bg-white border border-slate-200 rounded-xl p-4 shadow-xs hover:border-indigo-300 hover:shadow-sm transition-all flex items-start justify-between"
                >
                  <div>
                    <p className="text-xs font-medium text-slate-500">{k.label}</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1">{k.value}</p>
                    {k.sub && <p className="text-xs text-slate-400 mt-0.5">{k.sub}</p>}
                  </div>
                  <div className={`p-2.5 rounded-lg ${k.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <h3 className="text-base font-semibold text-slate-900 mb-4">Sentiment Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} label>
                      {pieData.map((_, i) => (
                        <Cell key={i} fill={SENTIMENT_COLORS[i % SENTIMENT_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <h3 className="text-base font-semibold text-slate-900 mb-4">Theme-wise Sentiment Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={themeChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Positive" stackId="a" fill="#10b981" />
                    <Bar dataKey="Negative" stackId="a" fill="#f43f5e" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Recent Complaints & Positive Feedback */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
              <h3 className="text-base font-semibold text-rose-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> Recent Complaints
              </h3>
              {stats.recent_complaints?.length > 0 ? (
                <div className="space-y-2">
                  {stats.recent_complaints.map((c) => (
                    <div key={c.id} className="p-3 bg-rose-50/50 border border-rose-100 rounded-lg text-sm text-slate-700">
                      <p>{c.review_text}</p>
                      <span className="text-xs text-slate-400">{c.business_name}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No negative reviews in this selection.</p>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
              <h3 className="text-base font-semibold text-emerald-800 flex items-center gap-2">
                <ThumbsUp className="w-4 h-4" /> Recent Positive Feedback
              </h3>
              {stats.recent_positive?.length > 0 ? (
                <div className="space-y-2">
                  {stats.recent_positive.map((p) => (
                    <div key={p.id} className="p-3 bg-emerald-50/50 border border-emerald-100 rounded-lg text-sm text-slate-700">
                      <p>{p.review_text}</p>
                      <span className="text-xs text-slate-400">{p.business_name}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No positive reviews in this selection.</p>
              )}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
            <h3 className="text-base font-semibold text-slate-900 mb-3">Recent AI & Approval Activity</h3>
            {stats.recent_activity?.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {stats.recent_activity.map((act) => (
                  <div key={act.id} className="py-2.5 flex items-center justify-between text-sm">
                    <div>
                      <span className="font-medium text-slate-800">{act.action}</span>
                      {act.actor_name && <span className="text-indigo-600"> by {act.actor_name}</span>}
                      <span className="text-slate-500"> — Review #{act.review_id} ({act.notes})</span>
                    </div>
                    <span className="text-xs text-slate-400">{act.created_at}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No activity recorded yet.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
