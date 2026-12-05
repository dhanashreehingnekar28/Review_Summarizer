import React from 'react';
import {
  LayoutDashboard,
  UploadCloud,
  Search,
  Layers,
  FileText,
  MessageSquarePlus,
  CheckSquare,
  FlaskConical,
  Settings as SettingsIcon,
  User,
  Building2,
  Users,
  LogOut,
  BookOpenCheck,
  X,
} from 'lucide-react';

export default function Sidebar({
  activeTab,
  setActiveTab,
  isOpen,
  setIsOpen,
  aiStatus,
  user,
  onLogout,
}) {
  const isAdmin = user?.role === 'admin';

  const mainNav = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { id: 'upload', label: 'Upload Reviews', icon: UploadCloud, show: isAdmin },
    { id: 'explorer', label: 'Review Explorer', icon: Search, show: true },
    { id: 'themes', label: 'Theme Analysis', icon: Layers, show: true },
    { id: 'summary', label: 'AI Summary', icon: FileText, show: true },
    { id: 'generator', label: 'Response Generator', icon: MessageSquarePlus, show: true },
    { id: 'approvals', label: 'Approval Centre', icon: CheckSquare, show: true },
    { id: 'evaluation', label: 'Evaluation', icon: FlaskConical, show: isAdmin },
  ].filter((item) => item.show);

  const accountNav = [
    { id: 'profile', label: 'My Profile', icon: User, show: true },
    { id: 'businesses', label: 'Business Management', icon: Building2, show: isAdmin },
    { id: 'team', label: 'Team Management', icon: Users, show: isAdmin },
    { id: 'settings', label: 'Settings', icon: SettingsIcon, show: isAdmin },
  ].filter((item) => item.show);

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}
      <aside
        className={`fixed top-0 left-0 z-40 h-screen w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Branding */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
              <BookOpenCheck className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-tight">Guestbook</h1>
              <p className="text-[11px] text-slate-500">Guest Feedback Management</p>
            </div>
          </div>
          <button
            className="lg:hidden p-1 text-slate-500 hover:text-slate-800"
            onClick={() => setIsOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Independently scrollable nav */}
        <div className="flex-1 overflow-y-auto p-3 space-y-5">
          <nav className="space-y-1">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Workspace
            </p>
            {mainNav.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-indigo-600' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <nav className="space-y-1 pt-2 border-t border-slate-100">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Account
            </p>
            {accountNav.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-indigo-600' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
            <button
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Logout</span>
            </button>
          </nav>
        </div>

        {/* Footer Status */}
        <div className="p-3 border-t border-slate-200 space-y-2 shrink-0">
          {user && (
            <div className="px-2 py-1 text-xs text-slate-600 truncate">
              <span className="font-semibold text-slate-800">{user.name}</span>
              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-[10px] uppercase font-semibold text-slate-600">
                {user.role}
              </span>
            </div>
          )}
          <div
            title={aiStatus?.tooltip || 'Checking AI provider status...'}
            className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 cursor-help ${
              aiStatus?.status === 'active'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : aiStatus?.status === 'fallback'
                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                : 'bg-slate-100 text-slate-700 border border-slate-200'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                aiStatus?.status === 'active'
                  ? 'bg-emerald-500'
                  : aiStatus?.status === 'fallback'
                  ? 'bg-amber-500'
                  : 'bg-slate-400'
              }`}
            />
            <span className="truncate">{aiStatus?.label || 'AI Disconnected'}</span>
          </div>
        </div>
      </aside>
    </>
  );
}
