import React, { useEffect, useState } from 'react';
import { Users, UserPlus, CheckCircle2, XCircle } from 'lucide-react';
import { api } from '../api/client';

export default function TeamManagement({ notify }) {
  const [users, setUsers] = useState([]);
  const [businesses, setBusinesses] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', password: '', business_ids: [] });

  const load = async () => {
    try {
      const [uRes, bRes] = await Promise.all([api.listUsers(), api.listBusinesses()]);
      setUsers(uRes.users || []);
      setBusinesses(bRes.businesses || []);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleBiz = (id) => {
    setForm((prev) => ({
      ...prev,
      business_ids: prev.business_ids.includes(id)
        ? prev.business_ids.filter((x) => x !== id)
        : [...prev.business_ids, id],
    }));
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    try {
      await api.createStaff(form);
      notify('Staff account created!');
      setForm({ name: '', email: '', password: '', business_ids: [] });
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleToggleActive = async (u) => {
    try {
      await api.updateStaff(u.id, { is_active: !u.is_active });
      notify(`Account ${u.is_active ? 'deactivated' : 'activated'}.`);
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Team Management</h2>
        <p className="text-sm text-slate-500">Create staff accounts, assign businesses, and manage access</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
        <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-indigo-600" /> Add Staff Member
        </h3>
        <form onSubmit={handleCreateStaff} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Staff Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="email"
              required
              placeholder="staff@hotel.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Initial Password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-600 mb-2">Assign Businesses:</p>
            <div className="flex flex-wrap gap-2">
              {businesses.map((b) => (
                <label key={b.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 rounded-lg text-xs cursor-pointer bg-slate-50">
                  <input
                    type="checkbox"
                    checked={form.business_ids.includes(b.id)}
                    onChange={() => toggleBiz(b.id)}
                  />
                  {b.name}
                </label>
              ))}
            </div>
          </div>
          <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700">
            Create Staff Account
          </button>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
          <Users className="w-4 h-4 text-indigo-600" />
          <h3 className="text-base font-semibold text-slate-900">Team Members</h3>
        </div>
        <div className="divide-y divide-slate-100">
          {users.map((u) => (
            <div key={u.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-semibold text-slate-900">
                  {u.name}{' '}
                  <span className="ml-1 text-[11px] uppercase px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                    {u.role}
                  </span>
                </p>
                <p className="text-xs text-slate-500">{u.email}</p>
                {u.role === 'staff' && (
                  <p className="text-xs text-slate-500 mt-1">
                    Assigned: {(u.businesses || []).map((b) => b.name).join(', ') || 'None'}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className={`inline-flex items-center gap-1 text-xs font-medium ${u.is_active ? 'text-emerald-700' : 'text-rose-600'}`}>
                  {u.is_active ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                  {u.is_active ? 'Active' : 'Deactivated'}
                </span>
                {u.role === 'staff' && (
                  <button
                    onClick={() => handleToggleActive(u)}
                    className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium hover:bg-slate-50"
                  >
                    {u.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
