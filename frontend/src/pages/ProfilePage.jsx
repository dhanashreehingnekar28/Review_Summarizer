import React, { useEffect, useState } from 'react';
import { User, Lock, ShieldCheck, LogOut } from 'lucide-react';
import { api } from '../api/client';

export default function ProfilePage({ user, onUserUpdated, onLogout, notify }) {
  const [name, setName] = useState(user?.name || '');
  const [passwords, setPasswords] = useState({ current_password: '', new_password: '' });
  const [sessions, setSessions] = useState([]);

  useEffect(() => {
    api.getSessions().then((res) => setSessions(res.sessions || [])).catch(() => {});
  }, []);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    try {
      await api.updateProfile(name);
      onUserUpdated({ ...user, name });
      notify('Profile updated!');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    try {
      await api.changePassword(passwords);
      setPasswords({ current_password: '', new_password: '' });
      notify('Password changed successfully!');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">My Profile</h2>
        <p className="text-sm text-slate-500">Manage your account details, password, and active sessions</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <User className="w-5 h-5 text-indigo-600" />
          <h3 className="text-base font-semibold text-slate-900">Account Information</h3>
        </div>
        <form onSubmit={handleProfileSave} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full px-3 py-2 border border-slate-200 bg-slate-50 rounded-lg text-sm text-slate-500"
              />
            </div>
          </div>
          <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700">
            Save Profile
          </button>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Lock className="w-5 h-5 text-indigo-600" />
          <h3 className="text-base font-semibold text-slate-900">Change Password</h3>
        </div>
        <form onSubmit={handlePasswordChange} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="password"
            required
            placeholder="Current Password"
            value={passwords.current_password}
            onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="New Password (min 6 chars)"
            value={passwords.new_password}
            onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <div className="sm:col-span-2">
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800">
              Update Password
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-indigo-600" />
            <h3 className="text-base font-semibold text-slate-900">Active Sessions ({sessions.length})</h3>
          </div>
          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg text-xs font-medium hover:bg-rose-100"
          >
            <LogOut className="w-3.5 h-3.5" /> Logout Current Session
          </button>
        </div>
        <div className="divide-y divide-slate-100 text-xs text-slate-600">
          {sessions.map((s) => (
            <div key={s.id} className="py-2 flex justify-between">
              <span className="font-mono">{s.token_jti.slice(0, 12)}...</span>
              <span>Expires: {s.expires_at.slice(0, 16)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
