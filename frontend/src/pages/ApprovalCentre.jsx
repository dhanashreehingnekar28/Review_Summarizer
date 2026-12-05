import React, { useEffect, useState } from 'react';
import { Check, X, Edit3, Send, ShieldCheck, MessageSquareWarning, Loader2 } from 'lucide-react';
import { api } from '../api/client';
import { SentimentBadge, ApprovalBadge } from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';

export default function ApprovalCentre({ notify, user }) {
  const [responses, setResponses] = useState([]);
  const [statusFilter, setStatusFilter] = useState('Pending Approval');
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');

  const isAdmin = user?.role === 'admin';

  const loadResponses = async () => {
    setLoading(true);
    try {
      const res = await api.listResponses(statusFilter);
      setResponses(res.responses || []);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResponses();
  }, [statusFilter]);

  const handleAdminAction = async (id, action) => {
    try {
      if (action === 'approve') {
        await api.approveResponse(id);
        notify('Response Approved!');
      } else if (action === 'reject') {
        const reason = window.prompt('Optional rejection reason:') || 'Rejected by admin';
        await api.rejectResponse(id, reason);
        notify('Response Rejected.');
      } else if (action === 'changes') {
        const reason = window.prompt('What changes are requested?') || 'Please revise tone/details';
        await api.requestChangesResponse(id, reason);
        notify('Changes Requested.');
      }
      await loadResponses();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSaveEdit = async (id) => {
    try {
      await api.editResponse(id, editText, 'Edited in Approval Centre');
      notify('Response edited!');
      setEditingId(null);
      await loadResponses();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSubmit = async (id) => {
    try {
      await api.submitResponse(id);
      notify('Submitted for Admin Approval!');
      await loadResponses();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Approval Centre</h2>
          <p className="text-sm text-slate-500">
            Human-in-the-loop review workflow: Draft → Pending Approval → Approved / Rejected
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
        >
          <option value="">All Statuses</option>
          <option value="Draft">Draft</option>
          <option value="Pending Approval">Pending Approval</option>
          <option value="Changes Requested">Changes Requested</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
        </select>
      </div>

      <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 flex items-center gap-3 text-sm text-indigo-900">
        <ShieldCheck className="w-5 h-5 text-indigo-600 shrink-0" />
        <span>
          <strong>Safeguard Active:</strong> Guestbook never automatically publishes responses to external platforms. Staff cannot approve their own submissions.
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading approval queue...
        </div>
      ) : responses.length === 0 ? (
        <EmptyState
          title={`No "${statusFilter || 'Matching'}" Responses`}
          description="Try switching the status filter or generate drafts in the Response Generator."
        />
      ) : (
        <div className="space-y-4">
          {responses.map((item) => (
            <div key={item.id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-indigo-700">{item.business_name}</span>
                  <span className="text-xs font-mono text-slate-400">• Review #{item.review_id}</span>
                  <SentimentBadge sentiment={item.sentiment} />
                </div>
                <ApprovalBadge status={item.status} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-slate-50 rounded-lg p-3.5">
                  <p className="text-xs font-semibold text-slate-400 uppercase mb-1">Original Review</p>
                  <p className="text-sm text-slate-700">{item.review_text}</p>
                </div>

                <div className="bg-indigo-50/40 border border-indigo-100 rounded-lg p-3.5 space-y-2">
                  <p className="text-xs font-semibold text-indigo-700 uppercase">Current Draft</p>
                  {editingId === item.id ? (
                    <div className="space-y-2">
                      <textarea
                        rows={4}
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleSaveEdit(item.id)}
                          className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-medium"
                        >
                          Save Changes
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-800">{item.current_response}</p>
                  )}
                  {item.rejection_reason && (
                    <p className="text-xs text-rose-700 bg-rose-50 p-2 rounded">
                      <strong>Note:</strong> {item.rejection_reason}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500">
                <div>
                  {item.created_by_name && <span>Created by: <strong>{item.created_by_name}</strong></span>}
                  {item.approved_by_name && <span className="ml-3">Approved by: <strong>{item.approved_by_name}</strong></span>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      setEditingId(item.id);
                      setEditText(item.current_response);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>

                  {(item.status === 'Draft' || item.status === 'Changes Requested') && (
                    <button
                      onClick={() => handleSubmit(item.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-medium hover:bg-indigo-700"
                    >
                      <Send className="w-3.5 h-3.5" /> Submit for Approval
                    </button>
                  )}

                  {isAdmin && item.status === 'Pending Approval' && (
                    <>
                      <button
                        onClick={() => handleAdminAction(item.id, 'changes')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-orange-50 border border-orange-200 text-orange-700 rounded-lg text-xs font-medium hover:bg-orange-100"
                      >
                        <MessageSquareWarning className="w-3.5 h-3.5" /> Request Changes
                      </button>
                      <button
                        onClick={() => handleAdminAction(item.id, 'reject')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs font-medium hover:bg-rose-100"
                      >
                        <X className="w-3.5 h-3.5" /> Reject
                      </button>
                      <button
                        onClick={() => handleAdminAction(item.id, 'approve')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-700"
                      >
                        <Check className="w-3.5 h-3.5" /> Approve
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
