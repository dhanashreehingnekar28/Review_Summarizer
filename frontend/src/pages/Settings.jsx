import React, { useEffect, useState } from 'react';
import { Trash2, Shield, Cpu, Download, Wifi } from 'lucide-react';
import { api } from '../api/client';

export default function Settings({ notify, onSettingsChanged }) {
  const [settings, setSettings] = useState(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [modelInput, setModelInput] = useState('gemini-2.5-flash');
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    api.getSettings()
      .then((s) => {
        setSettings(s);
        setModelInput(s.gemini_model || 'gemini-2.5-flash');
      })
      .catch((err) => notify(err.message, 'error'));
  }, []);

  const handleModeChange = async (mode) => {
    try {
      const updated = await api.updateSettings({ ai_mode: mode });
      setSettings(updated);
      onSettingsChanged?.(updated);
      notify(`AI mode updated to "${mode}".`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSaveAiConfig = async (e) => {
    e.preventDefault();
    try {
      const payload = { gemini_model: modelInput };
      if (apiKeyInput.trim()) payload.gemini_api_key = apiKeyInput.trim();
      const updated = await api.updateSettings(payload);
      setSettings(updated);
      setApiKeyInput('');
      onSettingsChanged?.(updated);
      notify('AI configuration updated (stored in backend memory/env).');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    try {
      const res = await api.testAiConnection();
      notify(res.message, res.ok ? 'success' : 'error');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setTesting(false);
    }
  };

  const handleClearData = async () => {
    if (!window.confirm('Are you sure you want to delete all uploaded reviews and analysis results?')) return;
    try {
      await api.clearAllReviews();
      notify('All reviews and analysis data cleared.');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Settings</h2>
        <p className="text-sm text-slate-500">Configure AI provider, test API connectivity, and manage data</p>
      </div>

      {settings && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="w-5 h-5 text-indigo-600" />
              <h3 className="text-base font-semibold text-slate-900">AI Configuration</h3>
            </div>
            <button
              onClick={handleTestConnection}
              disabled={testing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-medium hover:bg-indigo-100"
            >
              <Wifi className="w-3.5 h-3.5" /> {testing ? 'Testing...' : 'Test API Connection'}
            </button>
          </div>

          <form onSubmit={handleSaveAiConfig} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Gemini Model</label>
              <input
                type="text"
                value={modelInput}
                onChange={(e) => setModelInput(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Update API Key ({settings.has_api_key ? 'Key Configured' : 'Not Set'})
              </label>
              <input
                type="password"
                placeholder="Paste new GEMINI_API_KEY..."
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700">
                Save AI Configuration
              </button>
            </div>
          </form>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-2">Processing Mode</label>
            <div className="flex flex-wrap gap-2">
              {['auto', 'live', 'demo'].map((m) => (
                <button
                  key={m}
                  onClick={() => handleModeChange(m)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium border ${
                    settings.ai_mode === m
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {m === 'demo' ? 'FALLBACK' : m.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-indigo-600" />
          <h3 className="text-base font-semibold text-slate-900">Data Management & Safeguards</h3>
        </div>
        <div className="flex flex-wrap gap-3 pt-1">
          <a
            href="/api/reviews/export"
            download
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-4 h-4 text-indigo-600" /> Export Reviews (CSV)
          </a>
          <button
            onClick={handleClearData}
            className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 text-white rounded-lg text-sm font-medium hover:bg-rose-700"
          >
            <Trash2 className="w-4 h-4" /> Clear All Review Data
          </button>
        </div>
      </div>
    </div>
  );
}
