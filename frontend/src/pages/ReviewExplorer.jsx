import React, { useEffect, useState } from 'react';
import { Search, Loader2, RefreshCw, Eye, X } from 'lucide-react';
import { api } from '../api/client';
import { SentimentBadge, ApprovalBadge } from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';

export default function ReviewExplorer({ notify, initialFilter = {} }) {
  const [reviews, setReviews] = useState([]);
  const [themes, setThemes] = useState([]);
  const [businesses, setBusinesses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reanalyzingId, setReanalyzingId] = useState(null);
  const [selectedReview, setSelectedReview] = useState(null);

  const [filters, setFilters] = useState({
    search: '',
    business_id: '',
    sentiment: initialFilter.sentiment || '',
    theme: initialFilter.theme || '',
    rating: '',
    approval_status: '',
    analysis_status: '',
    data_type: '',
    date_from: '',
    date_to: '',
  });

  const loadReviews = async () => {
    setLoading(true);
    try {
      const [revRes, themeRes, bizRes] = await Promise.all([
        api.listReviews(filters),
        api.getThemes(),
        api.listBusinesses(),
      ]);
      setReviews(revRes.reviews || []);
      setThemes(themeRes.themes || []);
      setBusinesses(bizRes.businesses || []);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReviews();
  }, [
    filters.business_id,
    filters.sentiment,
    filters.theme,
    filters.rating,
    filters.approval_status,
    filters.analysis_status,
    filters.data_type,
    filters.date_from,
    filters.date_to,
  ]);

  const handleReanalyze = async (reviewId) => {
    setReanalyzingId(reviewId);
    try {
      await api.reanalyzeReview(reviewId);
      notify(`Review #${reviewId} reanalysed!`);
      await loadReviews();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setReanalyzingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Review Explorer</h2>
        <p className="text-sm text-slate-500">
          Search, filter, inspect, and reanalyse individual customer reviews
        </p>
      </div>

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadReviews();
        }}
        className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search review text..."
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <select
          value={filters.business_id}
          onChange={(e) => setFilters({ ...filters, business_id: e.target.value })}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <option value="">All Businesses</option>
          {businesses.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        <select
          value={filters.sentiment}
          onChange={(e) => setFilters({ ...filters, sentiment: e.target.value })}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <option value="">All Sentiments</option>
          <option value="Positive">Positive</option>
          <option value="Negative">Negative</option>
          <option value="Neutral">Neutral</option>
          <option value="Insufficient Content">Insufficient Content</option>
        </select>
        <select
          value={filters.theme}
          onChange={(e) => setFilters({ ...filters, theme: e.target.value })}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <option value="">All Themes</option>
          {themes.map((t) => (
            <option key={t.id} value={t.name}>{t.name}</option>
          ))}
        </select>
        <select
          value={filters.rating}
          onChange={(e) => setFilters({ ...filters, rating: e.target.value })}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <option value="">All Ratings</option>
          {[5, 4, 3, 2, 1].map((r) => (
            <option key={r} value={r}>{r} Stars</option>
          ))}
        </select>
        <select
          value={filters.approval_status}
          onChange={(e) => setFilters({ ...filters, approval_status: e.target.value })}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <option value="">All Approval Statuses</option>
          <option value="Draft">Draft</option>
          <option value="Pending Approval">Pending Approval</option>
          <option value="Changes Requested">Changes Requested</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
        </select>
        <select
          value={filters.analysis_status}
          onChange={(e) => setFilters({ ...filters, analysis_status: e.target.value })}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <option value="">All Analysis Statuses</option>
          <option value="analyzed">Analysed</option>
          <option value="unanalyzed">Not Yet Analysed</option>
        </select>
        <select
          value={filters.data_type}
          onChange={(e) => setFilters({ ...filters, data_type: e.target.value })}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <option value="">All Data Types</option>
          <option value="real">Real Customer Reviews</option>
          <option value="synthetic">Synthetic Sample</option>
        </select>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={filters.date_from}
            onChange={(e) => setFilters({ ...filters, date_from: e.target.value })}
            className="w-full px-2 py-2 border border-slate-300 rounded-lg text-xs"
          />
          <input
            type="date"
            value={filters.date_to}
            onChange={(e) => setFilters({ ...filters, date_to: e.target.value })}
            className="w-full px-2 py-2 border border-slate-300 rounded-lg text-xs"
          />
        </div>
      </form>

      {loading ? (
        <div className="flex items-center justify-center h-48 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading reviews...
        </div>
      ) : reviews.length === 0 ? (
        <EmptyState title="No Matching Reviews" description="Try adjusting your filters or upload reviews first." />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Review & Business</th>
                  <th className="py-3 px-4">Rating</th>
                  <th className="py-3 px-4">Sentiment & AI Analysis</th>
                  <th className="py-3 px-4">Themes</th>
                  <th className="py-3 px-4">Response Status</th>
                  <th className="py-3 px-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reviews.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3 px-4 max-w-md">
                      <div className="flex items-center gap-2 mb-0.5">
                        <p className="text-xs font-semibold text-indigo-700">{r.business_name}</p>
                        {Boolean(r.is_synthetic) && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold uppercase">
                            Synthetic
                          </span>
                        )}
                      </div>
                      <p className="text-slate-800">{r.review_text}</p>
                      <p className="text-xs text-slate-400 mt-1">
                        {r.source_platform} {r.review_date ? `• ${r.review_date}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-700 whitespace-nowrap">
                      {r.rating ? `${r.rating} ★` : '-'}
                    </td>
                    <td className="py-3 px-4 max-w-sm space-y-1">
                      <SentimentBadge sentiment={r.sentiment} />
                      {r.explanation && <p className="text-xs text-slate-600">{r.explanation}</p>}
                      {r.keywords?.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {r.keywords.map((kw, i) => (
                            <span key={i} className="text-[11px] px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded">
                              {kw}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {(r.themes || []).map((t, i) => (
                          <span key={i} className="text-xs px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded-md font-medium">
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <ApprovalBadge status={r.approval_status} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap space-x-1">
                      <button
                        onClick={() => setSelectedReview(r)}
                        className="p-1.5 text-slate-500 hover:text-indigo-600 rounded-lg hover:bg-indigo-50"
                        title="View Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleReanalyze(r.id)}
                        disabled={reanalyzingId === r.id}
                        className="p-1.5 text-slate-500 hover:text-indigo-600 rounded-lg hover:bg-indigo-50"
                        title="Reanalyse Review"
                      >
                        <RefreshCw className={`w-4 h-4 ${reanalyzingId === r.id ? 'animate-spin' : ''}`} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detailed Review Modal */}
      {selectedReview && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Review #{selectedReview.id} Details</h3>
              <button onClick={() => setSelectedReview(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div><strong className="text-slate-600">Business:</strong> {selectedReview.business_name}</div>
              <div><strong className="text-slate-600">Review:</strong> <p className="mt-1 p-3 bg-slate-50 rounded-lg">{selectedReview.review_text}</p></div>
              <div className="flex items-center gap-3">
                <SentimentBadge sentiment={selectedReview.sentiment} />
                <ApprovalBadge status={selectedReview.approval_status} />
              </div>
              {selectedReview.explanation && (
                <div><strong className="text-slate-600">AI Explanation:</strong> {selectedReview.explanation}</div>
              )}
              {selectedReview.current_response && (
                <div>
                  <strong className="text-slate-600">Generated Response:</strong>
                  <p className="mt-1 p-3 bg-indigo-50/50 border border-indigo-100 rounded-lg">{selectedReview.current_response}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
