import React, { useEffect, useState } from 'react';
import { AlertTriangle, Layers, Loader2 } from 'lucide-react';
import { api } from '../api/client';
import { SentimentBadge } from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';

export default function ThemeAnalysis({ notify }) {
  const [themes, setThemes] = useState([]);
  const [businesses, setBusinesses] = useState([]);
  const [businessId, setBusinessId] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([api.getThemes(businessId || null), api.listBusinesses()])
      .then(([res, bizRes]) => {
        setThemes(res.themes || []);
        setBusinesses(bizRes.businesses || []);
      })
      .catch((err) => notify(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [businessId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Theme Analysis</h2>
          <p className="text-sm text-slate-500">
            Semantic theme grouping with unique review counts, sentiment breakdown, and priority indicators
          </p>
        </div>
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
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading theme analysis...
        </div>
      ) : themes.length === 0 ? (
        <EmptyState
          title="No Themes Extracted Yet"
          description="Run AI Analysis from the Dashboard to group reviews into semantic themes."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {themes.map((t) => (
            <div
              key={t.id}
              className={`bg-white rounded-xl p-5 border shadow-xs space-y-3 ${
                t.requires_attention ? 'border-amber-300 ring-1 ring-amber-200' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="w-5 h-5 text-indigo-600" />
                  <h3 className="text-lg font-semibold text-slate-900">{t.name}</h3>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                    t.priority === 'High'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : t.requires_attention
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {t.requires_attention && <AlertTriangle className="w-3.5 h-3.5" />}
                  {t.priority || 'Normal'} Priority
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center bg-slate-50 rounded-lg p-2.5 text-xs">
                <div>
                  <span className="text-slate-500 block">Unique Reviews</span>
                  <span className="text-base font-bold text-slate-900">{t.unique_reviews_count}</span>
                </div>
                <div>
                  <span className="text-emerald-700 block">Positive</span>
                  <span className="text-base font-bold text-emerald-700">{t.positive_count}</span>
                </div>
                <div>
                  <span className="text-rose-700 block">Negative</span>
                  <span className="text-base font-bold text-rose-700">{t.negative_count}</span>
                </div>
                <div>
                  <span className="text-slate-600 block">Neutral</span>
                  <span className="text-base font-bold text-slate-700">{t.neutral_count}</span>
                </div>
              </div>

              <p className="text-sm text-slate-600">{t.summary}</p>

              {t.common_complaints?.length > 0 && (
                <div className="text-xs bg-rose-50/60 border border-rose-100 rounded-lg p-2.5">
                  <strong className="text-rose-800">Common Complaints:</strong>
                  <ul className="list-disc list-inside text-slate-700 mt-1">
                    {t.common_complaints.map((c, idx) => <li key={idx}>{c}</li>)}
                  </ul>
                </div>
              )}

              {t.representative_reviews?.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <p className="text-xs font-semibold uppercase text-slate-400">Representative Reviews</p>
                  {t.representative_reviews.map((rep) => (
                    <div key={rep.id} className="text-xs bg-slate-50 rounded-lg p-2.5 flex items-start justify-between gap-2">
                      <span className="text-slate-700">{rep.review_text}</span>
                      <SentimentBadge sentiment={rep.sentiment} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
