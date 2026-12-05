import React, { useEffect, useState } from 'react';
import { Menu, Loader2 } from 'lucide-react';
import Sidebar from './components/Sidebar';
import Toast from './components/Toast';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import UploadReviews from './pages/UploadReviews';
import ReviewExplorer from './pages/ReviewExplorer';
import ThemeAnalysis from './pages/ThemeAnalysis';
import AISummary from './pages/AISummary';
import ResponseGenerator from './pages/ResponseGenerator';
import ApprovalCentre from './pages/ApprovalCentre';
import Evaluation from './pages/Evaluation';
import ProfilePage from './pages/ProfilePage';
import BusinessManagement from './pages/BusinessManagement';
import TeamManagement from './pages/TeamManagement';
import Settings from './pages/Settings';
import { api, getToken, setToken } from './api/client';

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [explorerFilter, setExplorerFilter] = useState({});
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [aiStatus, setAiStatus] = useState({
    status: 'disconnected',
    label: 'AI Disconnected',
    tooltip: 'Checking AI provider status...',
  });

  const refreshAiStatus = () => {
    api.getAiStatus().then(setAiStatus).catch(() => {});
  };

  const notify = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  };

  const checkAuth = async () => {
    setAuthLoading(true);
    try {
      const setup = await api.getSetupStatus();
      setNeedsAdminSetup(setup.needs_admin_setup);
      if (!setup.needs_admin_setup && getToken()) {
        const me = await api.getMe();
        setUser(me.user);
        refreshAiStatus();
      }
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
    const handleUnauth = () => {
      setUser(null);
      notify('Session expired. Please sign in again.', 'error');
    };
    window.addEventListener('guestbook-unauthorized', handleUnauth);
    return () => window.removeEventListener('guestbook-unauthorized', handleUnauth);
  }, []);

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setToken(null);
    setUser(null);
    setActiveTab('dashboard');
    notify('Logged out successfully.');
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading Guestbook...
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthPage
          needsAdminSetup={needsAdminSetup}
          onAuthSuccess={(u) => {
            setUser(u);
            setNeedsAdminSetup(false);
            refreshAiStatus();
          }}
          notify={notify}
        />
        <Toast toast={toast} onClose={() => setToast(null)} />
      </>
    );
  }

  const renderPage = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <Dashboard
            notify={notify}
            user={user}
            onNavigate={setActiveTab}
            onNavigateWithFilter={(f) => {
              setExplorerFilter(f);
              setActiveTab('explorer');
            }}
          />
        );
      case 'upload':
        return <UploadReviews notify={notify} />;
      case 'explorer':
        return <ReviewExplorer notify={notify} initialFilter={explorerFilter} />;
      case 'themes':
        return <ThemeAnalysis notify={notify} />;
      case 'summary':
        return <AISummary notify={notify} />;
      case 'generator':
        return <ResponseGenerator notify={notify} />;
      case 'approvals':
        return <ApprovalCentre notify={notify} user={user} />;
      case 'evaluation':
        return <Evaluation notify={notify} />;
      case 'profile':
        return <ProfilePage user={user} onUserUpdated={setUser} onLogout={handleLogout} notify={notify} />;
      case 'businesses':
        return <BusinessManagement notify={notify} />;
      case 'team':
        return <TeamManagement notify={notify} />;
      case 'settings':
        return <Settings notify={notify} onSettingsChanged={refreshAiStatus} />;
      default:
        return <Dashboard notify={notify} user={user} onNavigate={setActiveTab} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 overflow-x-hidden">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isOpen={sidebarOpen}
        setIsOpen={setSidebarOpen}
        aiStatus={aiStatus}
        user={user}
        onLogout={handleLogout}
      />

      {/* Main content offset by fixed 16rem (w-64) sidebar on desktop */}
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <header className="h-16 bg-white border-b border-slate-200 px-4 flex items-center justify-between lg:hidden shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-slate-900">Guestbook</span>
          <div className="w-8" />
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {renderPage()}
        </main>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
