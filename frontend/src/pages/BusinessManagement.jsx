import React, { useEffect, useState } from 'react';
import { Building2, Plus, Trash2 } from 'lucide-react';
import { api } from '../api/client';

export default function BusinessManagement({ notify }) {
  const [businesses, setBusinesses] = useState([]);
  const [form, setForm] = useState({
    name: '',
    business_type: 'Hotel & Restaurant',
    description: '',
    response_preferences: '',
    default_tone: 'Professional',
    preferred_language: 'English',
    response_length: 'Medium',
  });

  const load = () => {
    api.listBusinesses().then((res) => setBusinesses(res.businesses || [])).catch((err) => notify(err.message, 'error'));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.createBusiness(form);
      notify('Business added!');
      setForm({
        name: '',
        business_type: 'Hotel & Restaurant',
        description: '',
        response_preferences: '',
        default_tone: 'Professional',
        preferred_language: 'English',
        response_length: 'Medium',
      });
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteData = async (id, name) => {
    if (!window.confirm(`Delete all reviews and analysis data for "${name}"?`)) return;
    try {
      await api.deleteBusinessData(id);
      notify(`Deleted all review data for ${name}.`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Business Management</h2>
        <p className="text-sm text-slate-500">Manage properties, response preferences, and isolated business data</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
        <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <Plus className="w-4 h-4 text-indigo-600" /> Add New Business
        </h3>
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="text"
            required
            placeholder="Business Name (e.g. Seaside Resort)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            type="text"
            placeholder="Business Type (e.g. Boutique Hotel)"
            value={form.business_type}
            onChange={(e) => setForm({ ...form, business_type: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            type="text"
            placeholder="Short Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm sm:col-span-2"
          />
          <select
            value={form.default_tone}
            onChange={(e) => setForm({ ...form, default_tone: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="Professional">Default Tone: Professional</option>
            <option value="Friendly">Default Tone: Friendly</option>
            <option value="Apologetic">Default Tone: Apologetic</option>
          </select>
          <select
            value={form.response_length}
            onChange={(e) => setForm({ ...form, response_length: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="Short">Length: Short</option>
            <option value="Medium">Length: Medium</option>
            <option value="Detailed">Length: Detailed</option>
          </select>
          <div className="sm:col-span-2">
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700">
              Create Business
            </button>
          </div>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {businesses.map((b) => (
          <div key={b.id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-2">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-indigo-600" />
                <div>
                  <h4 className="font-semibold text-slate-900">{b.name}</h4>
                  <p className="text-xs text-slate-500">{b.business_type}</p>
                </div>
              </div>
              <button
                onClick={() => handleDeleteData(b.id, b.name)}
                className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                title="Delete Business Review Data"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            {b.description && <p className="text-xs text-slate-600">{b.description}</p>}
            <div className="text-xs text-slate-500 pt-1">
              Tone: <strong>{b.default_tone}</strong> • Length: <strong>{b.response_length}</strong> • Language: <strong>{b.preferred_language}</strong>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
