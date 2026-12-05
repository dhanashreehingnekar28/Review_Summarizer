import React, { useEffect, useState } from 'react';
import { FlaskConical, Download, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { api } from '../api/client';
import EmptyState from '../components/EmptyState';

export default function Evaluation({ notify }) {
  const [run, setRun] = useState(null);
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const loadLatest = async () => {
    setLoading(true);
    try {
      const res = await api.getLatestEvaluation();
      setRun(res.run);
      setCases(res.cases || []);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLatest();
  }, []);

  const handleRunEval = async () => {
    setRunning(true);
    try {
      await api.runEvaluation();
      notify('Evaluation completed on 25 test cases!');
      await loadLatest();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">AI Agent Evaluation</h2>
          <p className="text-sm text-slate-500">
            Benchmarking sentiment classification & theme grouping on 25 manually labelled test reviews
          </p>
        </div>
        <div className="flex items-center gap-3">
          {run && (
            <a
              href="/api/evaluation/report"
              download
              className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="w-4 h-4 text-indigo-600" />
              Download Report (.md)
            </a>
          )}
          <button
            onClick={handleRunEval}
            disabled={running}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-60"
          >
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <FlaskConical className="w-4 h-4" />}
            {running ? 'Running Evaluation...' : 'Run Evaluation Suite'}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading evaluation results...
        </div>
      ) : !run ? (
        <EmptyState
          title="No Evaluation Run Yet"
          description="Click 'Run Evaluation Suite' to test the AI agent against 25 ground-truth hospitality reviews."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {[
              { label: 'Accuracy', val: `${(run.accuracy * 100).toFixed(1)}%` },
              { label: 'Macro Precision', val: `${(run.precision_macro * 100).toFixed(1)}%` },
              { label: 'Macro Recall', val: `${(run.recall_macro * 100).toFixed(1)}%` },
              { label: 'Macro F1-Score', val: `${(run.f1_macro * 100).toFixed(1)}%` },
              { label: 'Theme Overlap', val: `${(run.theme_overlap_score * 100).toFixed(1)}%` },
            ].map((m) => (
              <div key={m.label} className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs text-center">
                <p className="text-xs text-slate-500">{m.label}</p>
                <p className="text-2xl font-bold text-indigo-700 mt-1">{m.val}</p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Test Cases ({run.correct_count}/{run.total_cases} Correct)
              </h3>
              {run.is_demo && (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  Demo Mode Evaluation
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">#</th>
                    <th className="py-2.5 px-4">Test Review</th>
                    <th className="py-2.5 px-4">Expected</th>
                    <th className="py-2.5 px-4">Actual</th>
                    <th className="py-2.5 px-4">Result</th>
                    <th className="py-2.5 px-4">Themes (Exp vs Act)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cases.map((c) => (
                    <tr key={c.id} className={c.is_correct ? '' : 'bg-rose-50/40'}>
                      <td className="py-2.5 px-4 font-mono text-xs">{c.case_index}</td>
                      <td className="py-2.5 px-4 max-w-md">
                        <p className="text-slate-800">{c.review_text}</p>
                        {c.failure_reason && (
                          <p className="text-xs text-rose-600 mt-1">{c.failure_reason}</p>
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-medium">{c.expected_sentiment}</td>
                      <td className="py-2.5 px-4 font-medium">{c.actual_sentiment}</td>
                      <td className="py-2.5 px-4">
                        {c.is_correct ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 text-xs font-semibold">
                            <CheckCircle2 className="w-4 h-4" /> Correct
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-700 text-xs font-semibold">
                            <XCircle className="w-4 h-4" /> Incorrect
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        <div>Exp: {(c.expected_themes || []).join(', ')}</div>
                        <div>Act: {(c.actual_themes || []).join(', ')}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
