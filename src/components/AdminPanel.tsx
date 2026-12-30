import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Users,
  BarChart3,
  Globe,
  FileText,
  Activity,
  Search,
  Trash2,
  ArrowUpRight,
  Zap,
  Server,
  RefreshCw,
  Loader2,
  Lock,
  ShieldAlert,
  Ban,
  CheckCircle2,
  Clock,
  Database,
} from 'lucide-react';
import { cn, formatBytes } from '../utils/utils';
import { useAuth } from '../context/AuthContext';

interface AdminPanelProps {
  currentSubPath: string;
  onNavigateSubPath: (path: string) => void;
}

interface DashboardData {
  summary: {
    totalUsers: number;
    newUsers24h: number;
    activeSessions: number;
    pdfsProcessedToday: number;
    totalPdfsProcessed: number;
    totalBytesSaved: number;
    avgProcessingMs: number;
    totalPageViews: number;
  };
  system: {
    uptimeSeconds: number;
    dbSizeBytes: number;
    nodeVersion: string;
    tableCounts: {
      users: number;
      sessions: number;
      pageViews: number;
      toolEvents: number;
    };
  };
  recentActivity: Array<{
    id: string;
    tool: string;
    toolLabel: string;
    action: string;
    fileName: string | null;
    originalBytes: number;
    outputBytes: number;
    bytesSaved: number;
    durationMs: number;
    createdAt: number;
    userName: string;
    userEmail: string | null;
  }>;
  recentSignups: Array<{
    id: string;
    name: string;
    email: string;
    provider: string;
    role: string;
    status: string;
    created_at: number;
  }>;
  toolShare: Array<{
    tool: string;
    label: string;
    count: number;
    pct: number;
  }>;
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  avatar_url: string | null;
  provider: 'email' | 'google';
  role: 'user' | 'admin';
  status: 'active' | 'suspended';
  last_login_at: number | null;
  created_at: number;
  operations_count: number;
  active_sessions: number;
}

interface AnalyticsData {
  days: number;
  summary: {
    totalPageViews: number;
    uniqueVisitors: number;
    avgDurationMs: number;
    totalToolRuns: number;
  };
  trafficSources: Array<{
    source: string;
    visits: number;
    pct: number;
  }>;
  popularPages: Array<{
    route: string;
    name: string;
    views: number;
    uniqueVisitors: number;
    avgDurationMs: number;
  }>;
  toolPerformance: Array<{
    tool: string;
    label: string;
    runs: number;
    avgDurationMs: number;
    totalBytesSaved: number;
  }>;
  dailyTrend: Array<{
    date: string;
    pageViews: number;
    toolEvents: number;
  }>;
}

type AccessState = 'ok' | 'unauthenticated' | 'forbidden' | 'error';

const TOKEN_STORAGE_KEY = 'pdfcraft_auth_token';

const TOOL_COLORS = [
  'bg-red-600',
  'bg-blue-600',
  'bg-emerald-600',
  'bg-amber-600',
  'bg-purple-600',
  'bg-sky-600',
  'bg-rose-600',
  'bg-zinc-600',
];

function formatDurationMs(ms: number): string {
  if (!ms || ms <= 0) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const totalSeconds = Math.round(ms / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

function formatUptime(seconds: number): string {
  if (!seconds || seconds < 60) return `${seconds || 0}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ${mins % 60}m`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

function formatRelativeTime(timestamp: number | null): string {
  if (!timestamp) return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

function formatDateShort(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('en-CA');
}

async function adminFetch<T>(url: string, init: RequestInit = {}): Promise<{ status: number; data: T | null; error?: string }> {
  const headers = new Headers(init.headers || {});
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  } catch {}
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  try {
    const res = await fetch(url, {
      ...init,
      headers,
      credentials: 'include',
    });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const raw = await res.text();
    const isJson = contentType.includes('application/json') || raw.trim().startsWith('{');
    if (!isJson) {
      return {
        status: res.status || 503,
        data: null,
        error: 'Database API is unreachable. Make sure the server is running.',
      };
    }
    const parsed = JSON.parse(raw);
    if (!res.ok) {
      return {
        status: res.status,
        data: null,
        error: parsed?.error || `Request failed (${res.status})`,
      };
    }
    return { status: res.status, data: parsed as T };
  } catch (err: any) {
    return {
      status: 0,
      data: null,
      error: err?.message || 'Unable to connect to the server.',
    };
  }
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ currentSubPath, onNavigateSubPath }) => {
  const { user, loading: authLoading, openAuthModal, refreshUser } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [analyticsDays, setAnalyticsDays] = useState<7 | 30 | 90>(30);

  const [accessState, setAccessState] = useState<AccessState>('ok');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [usersList, setUsersList] = useState<AdminUserRow[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Determine active tab cleanly from normalized path
  const normalizedSubPath = (currentSubPath || '/admin').replace(/^\/+|\/+$/g, '').toLowerCase();
  const activeTab =
    normalizedSubPath === 'admin/users' || normalizedSubPath === 'admin-users'
      ? 'users'
      : normalizedSubPath === 'admin/analytics' || normalizedSubPath === 'admin-analytics'
        ? 'analytics'
        : 'dashboard';

  const handleTabChange = (e: React.MouseEvent<HTMLAnchorElement> | null, tab: 'dashboard' | 'users' | 'analytics') => {
    if (e) e.preventDefault();
    setActionError(null);
    setPendingDeleteId(null);
    if (tab === 'dashboard') onNavigateSubPath('/admin');
    if (tab === 'users') onNavigateSubPath('/admin/users');
    if (tab === 'analytics') onNavigateSubPath('/admin/analytics');
  };

  // Debounce user search input
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const loadActiveTabData = useCallback(async (isManualRefresh = false) => {
    if (authLoading) return;
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMessage(null);
    setActionError(null);

    try {
      let res: { status: number; data: any; error?: string };

      if (activeTab === 'dashboard') {
        res = await adminFetch<DashboardData>('/api/admin/dashboard');
      } else if (activeTab === 'users') {
        const q = debouncedSearch ? `?search=${encodeURIComponent(debouncedSearch)}` : '';
        res = await adminFetch<{ users: AdminUserRow[] }>(`/api/admin/users${q}`);
      } else {
        res = await adminFetch<AnalyticsData>(`/api/admin/analytics?days=${analyticsDays}`);
      }

      if (res.status === 401) {
        setAccessState('unauthenticated');
        setDashboard(null);
        setUsersList([]);
        setAnalytics(null);
        return;
      }

      if (res.status === 403) {
        setAccessState('forbidden');
        setErrorMessage(res.error || 'Your account does not have administrator permissions.');
        setDashboard(null);
        setUsersList([]);
        setAnalytics(null);
        return;
      }

      if (!res.data) {
        setAccessState('error');
        setErrorMessage(res.error || 'Failed to load data from database.');
        return;
      }

      setAccessState('ok');
      if (activeTab === 'dashboard') {
        setDashboard(res.data as DashboardData);
      } else if (activeTab === 'users') {
        setUsersList((res.data as { users: AdminUserRow[] }).users || []);
      } else {
        setAnalytics(res.data as AnalyticsData);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab, debouncedSearch, analyticsDays, authLoading, user?.id]);

  useEffect(() => {
    loadActiveTabData(false);
  }, [loadActiveTabData]);

  const handleToggleUserStatus = async (target: AdminUserRow) => {
    const nextStatus = target.status === 'active' ? 'suspended' : 'active';
    setActionBusyId(target.id);
    setActionError(null);
    const res = await adminFetch<{ user: AdminUserRow }>(`/api/admin/users/${encodeURIComponent(target.id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    setActionBusyId(null);
    if (!res.data?.user) {
      setActionError(res.error || 'Failed to update user status.');
      return;
    }
    setUsersList((prev) =>
      prev.map((u) =>
        u.id === target.id
          ? {
              ...u,
              status: res.data!.user.status,
              active_sessions: nextStatus === 'suspended' ? 0 : u.active_sessions,
            }
          : u
      )
    );
  };

  const handleConfirmDeleteUser = async (id: string) => {
    setActionBusyId(id);
    setActionError(null);
    const res = await adminFetch<{ success: boolean }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    setActionBusyId(null);
    setPendingDeleteId(null);
    if (!res.data?.success) {
      setActionError(res.error || 'Failed to delete user.');
      return;
    }
    setUsersList((prev) => prev.filter((u) => u.id !== id));
  };

  const maxTrendValue = analytics
    ? Math.max(1, ...analytics.dailyTrend.map((d) => Math.max(d.pageViews, d.toolEvents)))
    : 1;

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-16">
      {/* Admin Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-red-600 text-white flex items-center justify-center shadow-lg shadow-red-600/30 shrink-0">
            <Server className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-black tracking-tight text-zinc-900 dark:text-zinc-100">
                Admin Control Center
              </h1>
              <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">
                Live Database
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Real-time metrics, registered users, traffic sources, and tool activity from SQLite.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Sub Navigation Tabs */}
          <div className="flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 p-1.5 rounded-2xl">
            <a
              href="/admin"
              onClick={(e) => handleTabChange(e, 'dashboard')}
              className={cn(
                'px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2',
                activeTab === 'dashboard'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              )}
            >
              <LayoutDashboard className="w-4 h-4 text-red-600" />
              Dashboard
            </a>
            <a
              href="/admin/users"
              onClick={(e) => handleTabChange(e, 'users')}
              className={cn(
                'px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2',
                activeTab === 'users'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              )}
            >
              <Users className="w-4 h-4 text-red-600" />
              Users
            </a>
            <a
              href="/admin/analytics"
              onClick={(e) => handleTabChange(e, 'analytics')}
              className={cn(
                'px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2',
                activeTab === 'analytics'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              )}
            >
              <BarChart3 className="w-4 h-4 text-red-600" />
              Analytics
            </a>
          </div>

          <button
            type="button"
            onClick={() => loadActiveTabData(true)}
            disabled={loading || refreshing}
            title="Refresh from database"
            className="p-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={cn('w-4 h-4', (loading || refreshing) && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-16 text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-red-600 mx-auto" />
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Loading live data from database...
          </p>
        </div>
      )}

      {/* 401 Unauthenticated State */}
      {!loading && accessState === 'unauthenticated' && (
        <div className="max-w-lg mx-auto bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-10 text-center space-y-5 shadow-xs">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-600 flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-black text-zinc-900 dark:text-zinc-100">
              Administrator Sign-In Required
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Sign in with your administrator account to view live users, page views, and tool activity from the database.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAuthModal('login', 'Sign in with your administrator account to access the Admin Panel.')}
            className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-bold text-sm rounded-xl shadow-md shadow-red-600/20 transition-all cursor-pointer"
          >
            Sign In
          </button>
        </div>
      )}

      {/* 403 Forbidden State */}
      {!loading && accessState === 'forbidden' && (
        <div className="max-w-xl mx-auto bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-10 text-center space-y-5 shadow-xs">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-black text-zinc-900 dark:text-zinc-100">
              Admin Access Not Granted
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              You are signed in as{' '}
              <span className="font-bold text-zinc-800 dark:text-zinc-200">{user?.email || 'this account'}</span>,
              which currently has the <span className="font-mono font-bold">user</span> role.
            </p>
            <p className="text-xs text-zinc-400 leading-relaxed pt-1">
              Add <span className="font-mono text-zinc-600 dark:text-zinc-300">ADMIN_EMAIL</span> set to{' '}
              <span className="font-mono text-zinc-600 dark:text-zinc-300">{user?.email || 'your email'}</span>{' '}
              in Settings → Secrets, restart the app, then click Re-check Access.
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await refreshUser();
              loadActiveTabData(true);
            }}
            className="px-5 py-2.5 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-bold text-xs rounded-xl cursor-pointer hover:opacity-90 transition-opacity"
          >
            Re-check Access
          </button>
        </div>
      )}

      {/* Error State */}
      {!loading && accessState === 'error' && (
        <div className="max-w-lg mx-auto bg-white dark:bg-zinc-900 border border-red-200 dark:border-red-900/50 rounded-3xl p-10 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-600 flex items-center justify-center">
            <Server className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">Unable to Load Database Data</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => loadActiveTabData(true)}
            className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl cursor-pointer"
          >
            Try Again
          </button>
        </div>
      )}

      {/* TAB CONTENT: DASHBOARD */}
      {!loading && accessState === 'ok' && activeTab === 'dashboard' && dashboard && (
        <div className="space-y-8">
          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-zinc-500 dark:text-zinc-400">
                <span className="text-xs font-bold uppercase tracking-wider">Registered Users</span>
                <Users className="w-5 h-5 text-red-600" />
              </div>
              <div className="flex items-baseline gap-2">
                <h3 className="text-3xl font-black text-zinc-900 dark:text-zinc-100">
                  {dashboard.summary.totalUsers.toLocaleString()}
                </h3>
                <span className="text-xs font-bold text-zinc-500">
                  {dashboard.summary.activeSessions} active session{dashboard.summary.activeSessions === 1 ? '' : 's'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                {dashboard.summary.newUsers24h} new signup{dashboard.summary.newUsers24h === 1 ? '' : 's'} in the last 24h
              </p>
            </div>

            <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-zinc-500 dark:text-zinc-400">
                <span className="text-xs font-bold uppercase tracking-wider">PDFs Processed Today</span>
                <Zap className="w-5 h-5 text-red-600" />
              </div>
              <div className="flex items-baseline gap-2">
                <h3 className="text-3xl font-black text-zinc-900 dark:text-zinc-100">
                  {dashboard.summary.pdfsProcessedToday.toLocaleString()}
                </h3>
                <span className="text-xs font-bold text-zinc-500">
                  {dashboard.summary.totalPdfsProcessed.toLocaleString()} total
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Avg processing time: {formatDurationMs(dashboard.summary.avgProcessingMs)}
              </p>
            </div>

            <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-zinc-500 dark:text-zinc-400">
                <span className="text-xs font-bold uppercase tracking-wider">Storage Saved</span>
                <Globe className="w-5 h-5 text-red-600" />
              </div>
              <div className="flex items-baseline gap-2">
                <h3 className="text-3xl font-black text-zinc-900 dark:text-zinc-100">
                  {formatBytes(dashboard.summary.totalBytesSaved)}
                </h3>
              </div>
              <p className="text-[11px] text-zinc-400">
                Measured from completed compressions ({dashboard.summary.totalPageViews.toLocaleString()} tracked views)
              </p>
            </div>

            <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-zinc-500 dark:text-zinc-400">
                <span className="text-xs font-bold uppercase tracking-wider">Database & Uptime</span>
                <Database className="w-5 h-5 text-emerald-500" />
              </div>
              <div className="flex items-baseline gap-2">
                <h3 className="text-3xl font-black text-zinc-900 dark:text-zinc-100">
                  {formatBytes(dashboard.system.dbSizeBytes)}
                </h3>
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
                  Up {formatUptime(dashboard.system.uptimeSeconds)}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                SQLite WAL • Node {dashboard.system.nodeVersion}
              </p>
            </div>
          </div>

          {/* Recent Activity & Tool Share */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 bg-white dark:bg-zinc-900 p-6 sm:p-8 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">Recent Tool Activity</h3>
                  <p className="text-xs text-zinc-500">Latest real PDF operations recorded in the database.</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleTabChange(null, 'users')}
                  className="text-xs font-bold text-red-600 dark:text-red-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  View All Users <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {dashboard.recentActivity.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl space-y-2">
                  <Activity className="w-6 h-6 text-zinc-400 mx-auto" />
                  <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">No tool activity recorded yet</p>
                  <p className="text-xs text-zinc-400">
                    Process a PDF with any tool and it will appear here automatically.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {dashboard.recentActivity.map((act) => (
                    <div key={act.id} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-bold text-xs flex items-center justify-center shrink-0">
                          {act.userName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                            {act.userName}{' '}
                            <span className="font-normal text-zinc-500 dark:text-zinc-400">
                              — {act.action}
                              {act.fileName ? ` (${act.fileName})` : ''}
                            </span>
                          </p>
                          <p className="text-[10px] text-zinc-400">
                            {formatRelativeTime(act.createdAt)}
                            {act.durationMs > 0 ? ` • ${formatDurationMs(act.durationMs)}` : ''}
                            {act.bytesSaved > 0 ? ` • Saved ${formatBytes(act.bytesSaved)}` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 shrink-0">
                        {act.toolLabel}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Tool Usage Share */}
            <div className="bg-white dark:bg-zinc-900 p-6 sm:p-8 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-6">
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">Top Tool Share</h3>
                <p className="text-xs text-zinc-500">Real distribution of recorded operations.</p>
              </div>

              {dashboard.toolShare.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl">
                  <p className="text-xs text-zinc-400">No tool runs recorded yet.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {dashboard.toolShare.map((item, idx) => (
                    <div key={item.tool} className="space-y-1.5">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-zinc-700 dark:text-zinc-300">{item.label}</span>
                        <span className="text-zinc-900 dark:text-zinc-100">
                          {item.count} ({item.pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                        <div
                          className={cn('h-full rounded-full transition-all', TOOL_COLORS[idx % TOOL_COLORS.length])}
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Signups */}
          <div className="bg-white dark:bg-zinc-900 p-6 sm:p-8 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">Newest Registered Accounts</h3>
                <p className="text-xs text-zinc-500">Latest rows directly from the users table.</p>
              </div>
              <button
                type="button"
                onClick={() => handleTabChange(null, 'users')}
                className="text-xs font-bold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
              >
                Manage Users
              </button>
            </div>
            {dashboard.recentSignups.length === 0 ? (
              <p className="text-xs text-zinc-400 py-4">No registered users in the database yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {dashboard.recentSignups.map((u) => (
                  <div
                    key={u.id}
                    className="p-3.5 rounded-2xl border border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">{u.name}</p>
                      <p className="text-[11px] text-zinc-500 truncate">{u.email}</p>
                    </div>
                    <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                      {formatRelativeTime(u.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB CONTENT: USERS */}
      {!loading && accessState === 'ok' && activeTab === 'users' && (
        <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs overflow-hidden">
          <div className="p-6 sm:p-8 border-b border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                User Management ({usersList.length})
              </h3>
              <p className="text-xs text-zinc-500">Live registered accounts, roles, sessions, and activity counts.</p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search users by name or email..."
                className="w-full pl-10 pr-4 py-2 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-red-500 text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>

          {actionError && (
            <div className="mx-6 mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-xs font-medium text-red-700 dark:text-red-400">
              {actionError}
            </div>
          )}

          {usersList.length === 0 ? (
            <div className="p-16 text-center space-y-2">
              <Users className="w-8 h-8 text-zinc-400 mx-auto" />
              <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">No users found</p>
              <p className="text-xs text-zinc-400">
                {debouncedSearch ? `No registered accounts match "${debouncedSearch}".` : 'No users have registered yet.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50 dark:bg-zinc-800/50 text-[11px] font-bold text-zinc-400 uppercase tracking-wider border-b border-zinc-200 dark:border-zinc-800">
                    <th className="py-3.5 px-6">User</th>
                    <th className="py-3.5 px-6">Provider</th>
                    <th className="py-3.5 px-6">Role</th>
                    <th className="py-3.5 px-6">Activity</th>
                    <th className="py-3.5 px-6">Status</th>
                    <th className="py-3.5 px-6">Joined</th>
                    <th className="py-3.5 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
                  {usersList.map((u) => {
                    const isSelf = user?.id === u.id;
                    const isBusy = actionBusyId === u.id;
                    return (
                      <tr key={u.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            {u.avatar_url ? (
                              <img
                                src={u.avatar_url}
                                alt={u.name}
                                referrerPolicy="no-referrer"
                                className="w-9 h-9 rounded-xl object-cover shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-xl bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 font-bold flex items-center justify-center shrink-0">
                                {u.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <p className="font-bold text-zinc-900 dark:text-zinc-100">
                                {u.name}
                                {isSelf && (
                                  <span className="ml-2 text-[10px] font-semibold text-zinc-400">(You)</span>
                                )}
                              </p>
                              <p className="text-[11px] text-zinc-500">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <span
                            className={cn(
                              'px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider',
                              u.provider === 'google'
                                ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400'
                                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                            )}
                          >
                            {u.provider}
                          </span>
                        </td>
                        <td className="py-4 px-6 font-semibold text-zinc-800 dark:text-zinc-200 capitalize">
                          {u.role}
                        </td>
                        <td className="py-4 px-6 text-zinc-500">
                          <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                            {u.operations_count} op{u.operations_count === 1 ? '' : 's'}
                          </div>
                          <div className="text-[10px] text-zinc-400">
                            Last login: {formatRelativeTime(u.last_login_at)}
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold capitalize',
                              u.status === 'active'
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400'
                                : 'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400'
                            )}
                          >
                            <span
                              className={cn(
                                'w-1.5 h-1.5 rounded-full',
                                u.status === 'active' ? 'bg-emerald-500' : 'bg-red-500'
                              )}
                            />
                            {u.status}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-zinc-500 font-mono">
                          {formatDateShort(u.created_at)}
                        </td>
                        <td className="py-4 px-6 text-right">
                          {isSelf ? (
                            <span className="text-[11px] text-zinc-400">—</span>
                          ) : pendingDeleteId === u.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleConfirmDeleteUser(u.id)}
                                className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                              >
                                {isBusy ? 'Deleting...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setPendingDeleteId(null)}
                                className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-[11px] font-bold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleUserStatus(u)}
                                className="p-1.5 text-zinc-400 hover:text-amber-600 dark:hover:text-amber-400 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer disabled:opacity-50"
                                title={u.status === 'active' ? 'Suspend User' : 'Activate User'}
                              >
                                {u.status === 'active' ? (
                                  <Ban className="w-4 h-4" />
                                ) : (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setPendingDeleteId(u.id)}
                                className="p-1.5 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer disabled:opacity-50"
                                title="Delete User"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: ANALYTICS */}
      {!loading && accessState === 'ok' && activeTab === 'analytics' && analytics && (
        <div className="space-y-8">
          {/* Date Range Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Showing real database events from the last <span className="font-bold text-zinc-800 dark:text-zinc-200">{analytics.days} days</span>.
            </p>
            <div className="inline-flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl self-start sm:self-auto">
              {([7, 30, 90] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setAnalyticsDays(d)}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer',
                    analyticsDays === d
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                  )}
                >
                  {d}D
                </button>
              ))}
            </div>
          </div>

          {/* Analytics Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">Page Views</span>
              <h3 className="text-3xl font-black text-zinc-900 dark:text-zinc-100">
                {analytics.summary.totalPageViews.toLocaleString()}
              </h3>
            </div>
            <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">Unique Visitors</span>
              <h3 className="text-3xl font-black text-zinc-900 dark:text-zinc-100">
                {analytics.summary.uniqueVisitors.toLocaleString()}
              </h3>
            </div>
            <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-zinc-500">
                <span className="text-xs font-bold uppercase tracking-wider">Avg Page Time</span>
                <Clock className="w-4 h-4 text-red-600" />
              </div>
              <h3 className="text-3xl font-black text-zinc-900 dark:text-zinc-100">
                {formatDurationMs(analytics.summary.avgDurationMs)}
              </h3>
            </div>
            <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">Tool Operations</span>
              <h3 className="text-3xl font-black text-zinc-900 dark:text-zinc-100">
                {analytics.summary.totalToolRuns.toLocaleString()}
              </h3>
            </div>
          </div>

          {/* Daily Activity Trend */}
          <div className="bg-white dark:bg-zinc-900 p-6 sm:p-8 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">Daily Activity Trend</h3>
                <p className="text-xs text-zinc-500">Page views vs. completed tool runs per day.</p>
              </div>
              <div className="flex items-center gap-4 text-[11px] font-bold text-zinc-500">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-red-600" /> Page Views
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-zinc-400 dark:bg-zinc-500" /> Tool Runs
                </span>
              </div>
            </div>

            <div className="grid gap-2 items-end h-44 pt-4 border-b border-zinc-100 dark:border-zinc-800 pb-2" style={{ gridTemplateColumns: `repeat(${analytics.dailyTrend.length}, minmax(0, 1fr))` }}>
              {analytics.dailyTrend.map((day) => {
                const pvHeight = day.pageViews > 0 ? Math.max(8, Math.round((day.pageViews / maxTrendValue) * 100)) : 2;
                const teHeight = day.toolEvents > 0 ? Math.max(8, Math.round((day.toolEvents / maxTrendValue) * 100)) : 2;
                const label = day.date.slice(5);
                return (
                  <div
                    key={day.date}
                    className="flex flex-col items-center justify-end h-full gap-1.5"
                    title={`${day.date}: ${day.pageViews} views, ${day.toolEvents} tool runs`}
                  >
                    <div className="flex items-end justify-center gap-0.5 w-full flex-1">
                      <div
                        className={cn(
                          'w-2.5 sm:w-3 rounded-t-sm transition-all',
                          day.pageViews > 0 ? 'bg-red-600' : 'bg-zinc-100 dark:bg-zinc-800'
                        )}
                        style={{ height: `${pvHeight}%` }}
                      />
                      <div
                        className={cn(
                          'w-2.5 sm:w-3 rounded-t-sm transition-all',
                          day.toolEvents > 0 ? 'bg-zinc-500 dark:bg-zinc-400' : 'bg-zinc-100 dark:bg-zinc-800'
                        )}
                        style={{ height: `${teHeight}%` }}
                      />
                    </div>
                    <span className="text-[9px] font-mono text-zinc-400 truncate max-w-full">{label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Traffic Sources & Popular Pages Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Traffic Sources */}
            <div className="bg-white dark:bg-zinc-900 p-6 sm:p-8 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-6">
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                  <Globe className="w-5 h-5 text-red-600" />
                  Traffic Acquisition Sources
                </h3>
                <p className="text-xs text-zinc-500">Classified from real referrers and UTM parameters.</p>
              </div>

              {analytics.trafficSources.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl">
                  <p className="text-xs text-zinc-400">No traffic source data recorded in this period yet.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {analytics.trafficSources.map((item, idx) => (
                    <div
                      key={item.source}
                      className="space-y-1.5 bg-zinc-50 dark:bg-zinc-800/50 p-4 rounded-2xl border border-zinc-100 dark:border-zinc-800"
                    >
                      <div className="flex justify-between items-center text-xs font-bold gap-2">
                        <span className="text-zinc-800 dark:text-zinc-200 truncate">{item.source}</span>
                        <span className="text-zinc-500 font-normal shrink-0">
                          {item.visits.toLocaleString()} visit{item.visits === 1 ? '' : 's'} ({item.pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-zinc-200 dark:bg-zinc-700 rounded-full overflow-hidden">
                        <div
                          className={cn('h-full rounded-full', TOOL_COLORS[idx % TOOL_COLORS.length])}
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Popular Pages */}
            <div className="bg-white dark:bg-zinc-900 p-6 sm:p-8 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-6">
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-red-600" />
                  Popular Pages & Routes
                </h3>
                <p className="text-xs text-zinc-500">Most visited routes with unique visitors and avg duration.</p>
              </div>

              {analytics.popularPages.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl">
                  <p className="text-xs text-zinc-400">No page views recorded in this period yet.</p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {analytics.popularPages.map((page) => (
                    <div key={page.route} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 font-mono truncate">
                          {page.route}{' '}
                          <span className="font-sans font-normal text-zinc-500 ml-1">({page.name})</span>
                        </p>
                        <p className="text-[10px] text-zinc-400">
                          {page.uniqueVisitors} unique visitor{page.uniqueVisitors === 1 ? '' : 's'} • Avg duration:{' '}
                          {formatDurationMs(page.avgDurationMs)}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 shrink-0">
                        {page.views.toLocaleString()} view{page.views === 1 ? '' : 's'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Tool Performance Breakdown */}
          <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs overflow-hidden">
            <div className="p-6 sm:p-8 border-b border-zinc-200 dark:border-zinc-800">
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">Tool Performance Breakdown</h3>
              <p className="text-xs text-zinc-500">Runs, average processing speed, and storage saved per tool.</p>
            </div>
            {analytics.toolPerformance.length === 0 ? (
              <div className="p-10 text-center text-xs text-zinc-400">
                No tool operations recorded in this period yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-zinc-50 dark:bg-zinc-800/50 text-[11px] font-bold text-zinc-400 uppercase tracking-wider border-b border-zinc-200 dark:border-zinc-800">
                      <th className="py-3 px-6">Tool</th>
                      <th className="py-3 px-6">Runs</th>
                      <th className="py-3 px-6">Avg Time</th>
                      <th className="py-3 px-6 text-right">Storage Saved</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {analytics.toolPerformance.map((tp) => (
                      <tr key={tp.tool}>
                        <td className="py-3.5 px-6 font-bold text-zinc-900 dark:text-zinc-100">{tp.label}</td>
                        <td className="py-3.5 px-6 text-zinc-600 dark:text-zinc-300 font-mono">
                          {tp.runs.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-6 text-zinc-600 dark:text-zinc-300 font-mono">
                          {formatDurationMs(tp.avgDurationMs)}
                        </td>
                        <td className="py-3.5 px-6 text-right text-zinc-600 dark:text-zinc-300 font-mono">
                          {tp.totalBytesSaved > 0 ? formatBytes(tp.totalBytesSaved) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
