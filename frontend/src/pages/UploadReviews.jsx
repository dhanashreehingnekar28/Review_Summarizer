import React, { useEffect, useState } from 'react';
import { UploadCloud, Download, PlusCircle, FileSpreadsheet, Loader2, Sparkles } from 'lucide-react';
import { api } from '../api/client';

export default function UploadReviews({ notify }) {
  const [businesses, setBusinesses] = useState([]);
  const [businessId, setBusinessId] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);

  const [manual, setManual] = useState({
    review_text: '',
    rating: 5,
    source_platform: 'Manual Entry',
  });
  const [submittingManual, setSubmittingManual] = useState(false);

  useEffect(() => {
    api.listBusinesses()
      .then((res) => {
        const list = res.businesses || [];
        setBusinesses(list);
        if (list.length > 0) setBusinessId(String(list[0].id));
      })
      .catch((err) => notify(err.message, 'error'));
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      notify('Please select a .csv or .xlsx file first.', 'error');
      return;
    }
    if (!businessId) {
      notify('Please select a target business.', 'error');
      return;
    }
    setUploading(true);
    try {
      const res = await api.uploadReviews(file, Number(businessId));
      setUploadResult(res);
      notify(`Imported ${res.valid_reviews_inserted} valid reviews!`);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleReanalyze = async () => {
    setAnalyzing(true);
    try {
      await api.runFullAnalysis(businessId ? Number(businessId) : null, true);
      notify('Re-analysis completed for uploaded reviews!');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDownloadRejected = () => {
    if (!uploadResult?.rejected_rows?.length) return;
    const csvRows = [
      ['Row Number', 'Review Text', 'Reason'].join(','),
      ...uploadResult.rejected_rows.map((r) =>
        [r.row_number, `"${(r.review_text || '').replace(/"/g, '""')}"`, `"${r.reason}"`].join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'guestbook_rejected_rows.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!manual.review_text.trim()) {
      notify('Review text is mandatory.', 'error');
      return;
    }
    setSubmittingManual(true);
    try {
      await api.createManualReview({
        ...manual,
        business_id: businessId ? Number(businessId) : null,
        rating: Number(manual.rating),
      });
      notify('Manual review added successfully!');
      setManual({ ...manual, review_text: '' });
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmittingManual(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Upload Reviews</h2>
          <p className="text-sm text-slate-500">
            Import CSV or Excel (.xlsx) files for a specific business, or enter a review manually
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleReanalyze}
            disabled={analyzing}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg text-sm font-medium hover:bg-indigo-100 disabled:opacity-60"
          >
            {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Reanalyse Existing Reviews
          </button>
        </div>
      </div>

      {/* Target Business Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-wrap items-center gap-3">
        <label className="text-sm font-medium text-slate-700">Target Business:</label>
        <select
          value={businessId}
          onChange={(e) => setBusinessId(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white min-w-[240px]"
        >
          {businesses.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <FileSpreadsheet className="w-5 h-5 text-indigo-600" />
            <h3 className="text-base font-semibold text-slate-900">Bulk File Upload (.csv / .xlsx)</h3>
          </div>
          <form onSubmit={handleUpload} className="space-y-4">
            <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:border-indigo-400 transition-colors">
              <UploadCloud className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <input
                type="file"
                accept=".csv,.xlsx"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
              />
              <p className="text-xs text-slate-400 mt-2">
                Required: <code>Review Text</code>. Max 10 MB. Duplicates & missing rows are automatically flagged.
              </p>
            </div>
            <button
              type="submit"
              disabled={uploading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-60"
            >
              {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
              {uploading ? 'Validating & Importing...' : 'Upload & Validate File'}
            </button>
          </form>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <PlusCircle className="w-5 h-5 text-indigo-600" />
            <h3 className="text-base font-semibold text-slate-900">Manual Review Entry</h3>
          </div>
          <form onSubmit={handleManualSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Platform</label>
                <input
                  type="text"
                  value={manual.source_platform}
                  onChange={(e) => setManual({ ...manual, source_platform: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Rating (1–5)</label>
                <select
                  value={manual.rating}
                  onChange={(e) => setManual({ ...manual, rating: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {[5, 4, 3, 2, 1].map((r) => (
                    <option key={r} value={r}>{r} Stars</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Review Text *</label>
              <textarea
                rows={4}
                required
                placeholder="Enter customer review text..."
                value={manual.review_text}
                onChange={(e) => setManual({ ...manual, review_text: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submittingManual}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 disabled:opacity-60"
            >
              {submittingManual && <Loader2 className="w-4 h-4 animate-spin" />}
              Add Review
            </button>
          </form>
        </div>
      </div>

      {uploadResult && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Upload & Cleaning Summary</h3>
            {uploadResult.rejected_count > 0 && (
              <button
                onClick={handleDownloadRejected}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs font-medium hover:bg-rose-100"
              >
                <Download className="w-3.5 h-3.5" /> Download Rejected Rows ({uploadResult.rejected_count})
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="p-3 bg-slate-50 rounded-lg">
              <p className="text-xs text-slate-500">Total Rows</p>
              <p className="text-xl font-bold text-slate-900">{uploadResult.total_rows}</p>
            </div>
            <div className="p-3 bg-emerald-50 rounded-lg">
              <p className="text-xs text-emerald-700">Successful Imports</p>
              <p className="text-xl font-bold text-emerald-700">{uploadResult.valid_reviews_inserted}</p>
            </div>
            <div className="p-3 bg-rose-50 rounded-lg">
              <p className="text-xs text-rose-700">Rejected Rows</p>
              <p className="text-xl font-bold text-rose-700">{uploadResult.rejected_count}</p>
            </div>
          </div>

          {uploadResult.preview?.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-t border-slate-200">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3">ID</th>
                    <th className="py-2.5 px-3">Rating</th>
                    <th className="py-2.5 px-3">Platform</th>
                    <th className="py-2.5 px-3">Review Text (Preview)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {uploadResult.preview.map((r, i) => (
                    <tr key={i}>
                      <td className="py-2 px-3 font-mono text-xs">{r.external_review_id || '-'}</td>
                      <td className="py-2 px-3">{r.rating ?? '-'}</td>
                      <td className="py-2 px-3 text-xs">{r.source_platform}</td>
                      <td className="py-2 px-3 text-slate-700 max-w-xl truncate">{r.review_text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {/* Subtle Sample Dataset Section */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h3 className="text-sm font-semibold text-slate-800">Sample Dataset – For Testing</h3>
          <p className="text-xs text-slate-600">
            New to Guestbook? Download a sample dataset containing 100 synthetic hotel and restaurant reviews to explore the review analysis features.
          </p>
          <p className="text-[11px] text-slate-500 italic">
            These are synthetic reviews created for testing purposes. They are not real customer feedback.
          </p>
        </div>
        <a
          href="/api/reviews/sample-csv"
          download="guestbook_sample_reviews_100.csv"
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 shrink-0"
        >
          <Download className="w-4 h-4 text-indigo-600" />
          Download 100 Sample Reviews (CSV)
        </a>
      </div>
    </div>
  );
}
