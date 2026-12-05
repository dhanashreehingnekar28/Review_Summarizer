import React from 'react';

export function SentimentBadge({ sentiment }) {
  const styles = {
    Positive: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Negative: 'bg-rose-50 text-rose-700 border-rose-200',
    Neutral: 'bg-slate-100 text-slate-700 border-slate-200',
    'Insufficient Content': 'bg-amber-50 text-amber-800 border-amber-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        styles[sentiment] || styles.Neutral
      }`}
    >
      {sentiment || 'Unanalyzed'}
    </span>
  );
}

export function ApprovalBadge({ status }) {
  const styles = {
    Draft: 'bg-slate-100 text-slate-700 border-slate-300',
    'Pending Approval': 'bg-amber-50 text-amber-800 border-amber-200',
    'Changes Requested': 'bg-orange-50 text-orange-800 border-orange-200',
    Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        styles[status] || 'bg-slate-100 text-slate-600 border-slate-200'
      }`}
    >
      {status || 'No Draft'}
    </span>
  );
}
