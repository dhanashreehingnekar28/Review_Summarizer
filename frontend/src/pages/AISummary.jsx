import React, { useEffect, useState } from 'react';
import { FileText, Sparkles, Loader2, Link2 } from 'lucide-react';
import { api } from '../api/client';
import { SentimentBadge } from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';

export default function AISummary({ notify }) {
  const [businesses, setBusinesses] = useState([]);
  const [businessId, setBusinessId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const loadSummary = async () => {
    setLoading(true);
    try {
      const [sumRes, bizRes] = await Promise.all([
        api.getSummary(businessId || null),
        api.listBusinesses(),
      ]);
      setSummary(sumRes.summary);
      setBusinesses(bizRes.businesses || []);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSummary();
  }, [businessId]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await api.runSummary({
        business_id: businessId || '',
        date_from: dateFrom,
        date_to: dateTo,
      });
      notify('AI Summary generated from selected reviews!');
      await loadSummary();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">AI Summary</h2>
          <p className="text-sm text-slate-500">
            Executive summary, key insights, and evidence-backed recommendations
          </p>
        </div>
        <button
          onClick={handleGenerate}
          disabled={generating}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-60"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {generating ? 'Generating Summary...' : 'Generate AI Summary'}
        </button>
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
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        />
        <span className="text-xs text-slate-400">to</span>
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading summary...
        </div>
      ) : !summary ? (
        <EmptyState
          title="No AI Summary Generated Yet"
          description="Select a business or date range and click 'Generate AI Summary' to synthesize guest feedback."
        />
      ) : (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-600" /> Executive Summary
              </h3>
              {summary.is_demo && (
                <span className="text-xs px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                  Fallback Mode Output
                </span>
              )}
            </div>
            <p className="text-sm text-slate-800 leading-relaxed bg-indigo-50/60 border border-indigo-100 rounded-lg p-4">
              {summary.executive_summary}
            </p>
            <div className="text-sm text-slate-700 leading-relaxed">{summary.detailed_analysis}</div>
            {summary.overall_satisfaction && (
              <p className="text-xs font-semibold text-indigo-700">
                Overall Satisfaction: {summary.overall_satisfaction}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <h4 className="text-sm font-semibold text-emerald-800 mb-2">Most Appreciated Aspects</h4>
              <ul className="text-sm text-slate-700 space-y-1.5 list-disc list-inside">
                {(summary.most_appreciated || []).map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <h4 className="text-sm font-semibold text-rose-800 mb-2">Common Complaints</h4>
              <ul className="text-sm text-slate-700 space-y-1.5 list-disc list-inside">
                {(summary.common_complaints || []).map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <h4 className="text-sm font-semibold text-amber-800 mb-2">Areas Requiring Improvement</h4>
              <ul className="text-sm text-slate-700 space-y-1.5 list-disc list-inside">
                {(summary.improvement_areas || []).map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <h4 className="text-sm font-semibold text-blue-800 mb-2">Actionable Recommendations</h4>
              <ul className="text-sm text-slate-700 space-y-1.5 list-disc list-inside">
                {(summary.suggested_actions || []).map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            </div>
          </div>

          {summary.evidence_links?.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
              <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Link2 className="w-4 h-4 text-indigo-600" /> Supporting Review Evidence
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {summary.evidence_links.map((ev) => (
                  <div key={ev.review_id} className="p-3 bg-slate-50 rounded-lg text-xs flex items-start justify-between gap-2">
                    <span className="text-slate-700">
                      <strong className="text-slate-900">#{ev.review_id}:</strong> {ev.snippet}
                    </span>
                    <SentimentBadge sentiment={ev.sentiment} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
