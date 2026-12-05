import React, { useEffect, useState } from 'react';
import { Sparkles, RefreshCw, Save, Copy, Send, Loader2 } from 'lucide-react';
import { api } from '../api/client';
import { SentimentBadge, ApprovalBadge } from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';

export default function ResponseGenerator({ notify }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [batchLoading, setBatchLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [toneMap, setToneMap] = useState({});
  const [busyId, setBusyId] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.listReviews();
      setReviews(res.reviews || []);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleBatchGenerate = async () => {
    setBatchLoading(true);
    try {
      const res = await api.generateBatchResponses();
      notify(`Generated ${res.generated_count} new response drafts.`);
      await loadData();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBatchLoading(false);
    }
  };

  const handleGenerate = async (reviewId, regenerate = false) => {
    setBusyId(reviewId);
    const tone = toneMap[reviewId] || 'Professional';
    try {
      await api.generateResponse(reviewId, tone, regenerate);
      notify(regenerate ? `Response regenerated (${tone} tone)!` : `Draft generated (${tone} tone)!`);
      await loadData();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEdit = async (responseId) => {
    try {
      await api.editResponse(responseId, editText, 'Edited in Response Generator');
      notify('Draft saved!');
      setEditingId(null);
      await loadData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSubmitForApproval = async (responseId) => {
    try {
      await api.submitResponse(responseId);
      notify('Submitted for Admin Approval!');
      await loadData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    notify('Response copied to clipboard!');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48 text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading reviews...
      </div>
    );
  }

  if (reviews.length === 0) {
    return <EmptyState title="No Reviews Available" description="Upload reviews first to generate contextual responses." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Response Generator</h2>
          <p className="text-sm text-slate-500">
            Generate, customize tone, edit, and submit drafts for admin approval
          </p>
        </div>
        <button
          onClick={handleBatchGenerate}
          disabled={batchLoading}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-60"
        >
          {batchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {batchLoading ? 'Generating...' : 'Generate Missing Drafts'}
        </button>
      </div>

      <div className="space-y-4">
        {reviews.slice(0, 30).map((r) => (
          <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-indigo-700">{r.business_name} • #{r.id}</span>
                <div className="flex items-center gap-2">
                  <SentimentBadge sentiment={r.sentiment} />
                  {r.rating && <span className="text-xs font-medium text-slate-600">{r.rating} ★</span>}
                </div>
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">{r.review_text}</p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500 uppercase">Tone:</span>
                  <select
                    value={toneMap[r.id] || r.response_tone || 'Professional'}
                    onChange={(e) => setToneMap({ ...toneMap, [r.id]: e.target.value })}
                    className="px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                  >
                    <option value="Professional">Professional</option>
                    <option value="Friendly">Friendly</option>
                    <option value="Apologetic">Apologetic</option>
                  </select>
                </div>
                <ApprovalBadge status={r.approval_status} />
              </div>

              {r.current_response ? (
                editingId === r.response_id ? (
                  <div className="space-y-2">
                    <textarea
                      rows={4}
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleSaveEdit(r.response_id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-medium"
                      >
                        <Save className="w-3.5 h-3.5" /> Save Draft
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-600"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="text-sm text-slate-700 leading-relaxed">{r.current_response}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        onClick={() => {
                          setEditingId(r.response_id);
                          setEditText(r.current_response);
                        }}
                        className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleGenerate(r.id, true)}
                        disabled={busyId === r.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${busyId === r.id ? 'animate-spin' : ''}`} />
                        Regenerate
                      </button>
                      <button
                        onClick={() => handleCopy(r.current_response)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copy
                      </button>
                      {(r.approval_status === 'Draft' || r.approval_status === 'Changes Requested') && (
                        <button
                          onClick={() => handleSubmitForApproval(r.response_id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-medium hover:bg-indigo-700"
                        >
                          <Send className="w-3.5 h-3.5" /> Submit for Approval
                        </button>
                      )}
                    </div>
                  </>
                )
              ) : (
                <button
                  onClick={() => handleGenerate(r.id, false)}
                  disabled={busyId === r.id}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-indigo-600 text-white rounded-lg text-xs font-medium hover:bg-indigo-700"
                >
                  {busyId === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  Generate AI Draft
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
