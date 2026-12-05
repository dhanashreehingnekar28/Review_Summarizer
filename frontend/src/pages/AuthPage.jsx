import React, { useState } from 'react';
import { BookOpenCheck, Loader2, Lock, Mail, User } from 'lucide-react';
import { api, setToken } from '../api/client';

export default function AuthPage({ needsAdminSetup, onAuthSuccess, notify }) {
  const [mode, setMode] = useState(needsAdminSetup ? 'setup' : 'login');
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'setup') {
        const res = await api.setupAdmin(form);
        setToken(res.access_token);
        notify('Initial Admin account created! Welcome to Guestbook.');
        onAuthSuccess(res.user);
      } else if (mode === 'login') {
        const res = await api.login({ email: form.email, password: form.password });
        setToken(res.access_token);
        notify(`Welcome back, ${res.user.name}!`);
        onAuthSuccess(res.user);
      } else if (mode === 'forgot') {
        await api.forgotPassword({ email: form.email, new_password: form.password });
        notify('Password reset successfully. Please sign in.');
        setMode('login');
        setForm({ ...form, password: '' });
      }
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center mx-auto">
            <BookOpenCheck className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Guestbook</h1>
          <p className="text-xs font-medium uppercase tracking-wider text-indigo-600">
            Guest Feedback Management
          </p>
          <p className="text-sm text-slate-500 italic">"Understand every guest's experience."</p>
        </div>

        <div className="border-t border-slate-100 pt-5">
          <h2 className="text-lg font-semibold text-slate-900 mb-1">
            {mode === 'setup'
              ? 'Initial Admin Setup'
              : mode === 'forgot'
              ? 'Reset Password'
              : 'Sign in to your account'}
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            {mode === 'setup'
              ? 'Create the primary Administrator account for Guestbook.'
              : mode === 'forgot'
              ? 'Enter your registered email and a new password.'
              : 'Enter your credentials to access your workspace.'}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'setup' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    placeholder="Admin Name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  placeholder="you@hotel.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {mode === 'forgot' ? 'New Password' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  minLength={mode === 'login' ? 1 : 6}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'setup'
                ? 'Create Admin Account'
                : mode === 'forgot'
                ? 'Reset Password'
                : 'Sign In'}
            </button>
          </form>

          {!needsAdminSetup && (
            <div className="mt-4 text-center text-xs text-slate-500">
              {mode === 'login' ? (
                <button
                  type="button"
                  onClick={() => setMode('forgot')}
                  className="text-indigo-600 hover:underline font-medium"
                >
                  Forgot your password?
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="text-indigo-600 hover:underline font-medium"
                >
                  Back to Sign In
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
