import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  BarChart3, 
  TrendingUp, 
  Globe, 
  FileText, 
  CheckCircle2, 
  Activity, 
  ShieldCheck, 
  Search, 
  UserPlus, 
  Trash2, 
  ArrowUpRight, 
  Zap, 
  Lock, 
  Layers, 
  Server,
  Filter,
  Download
} from 'lucide-react';
import { cn } from '../utils/utils';
import { useAuth } from '../context/AuthContext';

interface AdminPanelProps {
  currentSubPath: string; // 'admin' | 'admin-users' | 'admin-analytics'
  onNavigateSubPath: (path: string) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ currentSubPath, onNavigateSubPath }) => {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');

  // Mock Users State
  const [usersList, setUsersList] = useState([
    { id: 'usr_101', name: 'Saniul Islam', email: 'saniul.client@gmail.com', role: 'Super Admin', provider: 'google', status: 'Active', joined: '2026-01-15' },
    { id: 'usr_102', name: 'Alex Morgan', email: 'alex.morgan@example.com', role: 'User', provider: 'email', status: 'Active', joined: '2026-02-10' },
    { id: 'usr_103', name: 'Elena Rostova', email: 'elena.r@designhub.io', role: 'User', provider: 'google', status: 'Active', joined: '2026-03-01' },
    { id: 'usr_104', name: 'Marcus Chen', email: 'm.chen@techcorp.com', role: 'User', provider: 'email', status: 'Suspended', joined: '2026-03-12' },
    { id: 'usr_105', name: 'Sarah Jenkins', email: 'sarah.j@freelance.org', role: 'User', provider: 'google', status: 'Active', joined: '2026-04-05' },
  ]);

  const handleDeleteUser = (id: string) => {
    if (confirm('Are you sure you want to delete this user?')) {
      setUsersList(prev => prev.filter(u => u.id !== id));
    }
  };

  const filteredUsers = usersList.filter(u => 
    u.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    u.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Determine active tab
  const activeTab = currentSubPath.includes('users') ? 'users' : currentSubPath.includes('analytics') ? 'analytics' : 'dashboard';

  const handleTabChange = (tab: 'dashboard' | 'users' | 'analytics') => {
    if (tab === 'dashboard') onNavigateSubPath('/admin');
    if (tab === 'users') onNavigateSubPath('/admin/users');
    if (tab === 'analytics') onNavigateSubPath('/admin/analytics');
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-16">
      {/* Admin Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-red-600 text-white flex items-center justify-center shadow-lg shadow-red-600/30">
            <Server className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-black tracking-tight text-zinc-900 dark:text-zinc-100">
                Admin Control Center
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-400 uppercase tracking-wider">
                Production
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Manage system metrics, registered users, traffic acquisition sources, and tool telemetry.
            </p>
          </div>
        </div>

        {/* Sub Navigation Tabs */}
        <div className="flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 p-1.5 rounded-2xl">
          <button
            type="button"
            onClick={() => handleTabChange('dashboard')}
            className={cn(
              'px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2',
              activeTab === 'dashboard'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            )}
          >
            <LayoutDashboard className="w-4 h-4 text-red-600" />
            Dashboard
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('users')}
            className={cn(
              'px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2',
              activeTab === 'users'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            )}
          >
            <Users className="w-4 h-4 text-red-600" />
            Users
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('analytics')}
            className={cn(
              'px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2',
              activeTab === 'analytics'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            )}
          >
            <BarChart3 className="w-4 h-4 text-red-600" />
            Analytics
          </button>
        </div>
      </div>

      {/* TAB CONTENT: DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-8">
          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-zinc-500 dark:text-zinc-400">
                <span className="text-xs font-bold uppercase tracking-wider">Total Registered Users</span>
                <Users className="w-5 h-5 text-red-600" />
              </div>
              <div className="flex items-baseline gap-2">
                <h3 className="text-3xl font-black text-zinc-900 dark:text-zinc-100">14,892</h3>
                <span className="text-xs font-bold text-emerald-600 flex items-center">
                  <TrendingUp className="w-3 h-3 mr-0.5" /> +12.4%
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">248 new signups in the last 24h</p>
            </div>

            <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-zinc-500 dark:text-zinc-400">
                <span className="text-xs font-bold uppercase tracking-wider">PDFs Processed Today</span>
                <Zap className="w-5 h-5 text-red-600" />
              </div>
              <div className="flex items-baseline gap-2">
                <h3 className="text-3xl font-black text-zinc-900 dark:text-zinc-100">62,410</h3>
                <span className="text-xs font-bold text-emerald-600 flex items-center">
                  <TrendingUp className="w-3 h-3 mr-0.5" /> +8.1%
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">Average processing time: 0.24s</p>
            </div>

            <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-zinc-500 dark:text-zinc-400">
                <span className="text-xs font-bold uppercase tracking-wider">Client Storage Saved</span>
                <Globe className="w-5 h-5 text-red-600" />
              </div>
              <div className="flex items-baseline gap-2">
                <h3 className="text-3xl font-black text-zinc-900 dark:text-zinc-100">1.84 TB</h3>
                <span className="text-xs font-bold text-emerald-600 flex items-center">
                  <TrendingUp className="w-3 h-3 mr-0.5" /> +18.9%
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">Via client-side WebAssembly compression</p>
            </div>

            <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-zinc-500 dark:text-zinc-400">
                <span className="text-xs font-bold uppercase tracking-wider">System Health</span>
                <Activity className="w-5 h-5 text-emerald-500" />
              </div>
              <div className="flex items-baseline gap-2">
                <h3 className="text-3xl font-black text-zinc-900 dark:text-zinc-100">99.9%</h3>
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
                  Optimal
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">Vercel & Cloud Run deployment stable</p>
            </div>
          </div>

          {/* Recent Activity & Quick Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 bg-white dark:bg-zinc-900 p-6 sm:p-8 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">Recent User Activity</h3>
                  <p className="text-xs text-zinc-500">Latest actions performed across all active sessions.</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleTabChange('users')}
                  className="text-xs font-bold text-red-600 dark:text-red-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  View All Users <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {[
                  { user: 'Saniul Islam', action: 'Compressed invoice_batch.pdf (-64% size)', time: '2 mins ago', tool: 'Compress' },
                  { user: 'Elena Rostova', action: 'Merged 4 PDF documents into project_final.pdf', time: '14 mins ago', tool: 'Merge' },
                  { user: 'Alex Morgan', action: 'Extracted PDF to 12 JPG images', time: '28 mins ago', tool: 'PDF to JPG' },
                  { user: 'Sarah Jenkins', action: 'Secured confidential_deed.pdf with AES-256', time: '45 mins ago', tool: 'Security' },
                ].map((act, idx) => (
                  <div key={idx} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-bold text-xs flex items-center justify-center shrink-0">
                        {act.user.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                          {act.user} <span className="font-normal text-zinc-500 dark:text-zinc-400">({act.action})</span>
                        </p>
                        <p className="text-[10px] text-zinc-400">{act.time}</p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 shrink-0">
                      {act.tool}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Tool Usage Share */}
            <div className="bg-white dark:bg-zinc-900 p-6 sm:p-8 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-6">
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">Top Tool Share</h3>
                <p className="text-xs text-zinc-500">Distribution of processing requests by tool.</p>
              </div>

              <div className="space-y-4">
                {[
                  { name: 'Compress PDF', pct: 32, color: 'bg-red-600' },
                  { name: 'Merge PDF', pct: 24, color: 'bg-blue-600' },
                  { name: 'PDF to JPG', pct: 18, color: 'bg-emerald-600' },
                  { name: 'Split PDF', pct: 14, color: 'bg-amber-600' },
                  { name: 'Edit & Security', pct: 12, color: 'bg-purple-600' },
                ].map((item, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-zinc-700 dark:text-zinc-300">{item.name}</span>
                      <span className="text-zinc-900 dark:text-zinc-100">{item.pct}%</span>
                    </div>
                    <div className="w-full h-2.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                      <div className={cn('h-full rounded-full', item.color)} style={{ width: `${item.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: USERS */}
      {activeTab === 'users' && (
        <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs overflow-hidden">
          <div className="p-6 sm:p-8 border-b border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">User Management</h3>
              <p className="text-xs text-zinc-500">View and manage registered accounts, roles, and authentication providers.</p>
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

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-50 dark:bg-zinc-800/50 text-[11px] font-bold text-zinc-400 uppercase tracking-wider border-b border-zinc-200 dark:border-zinc-800">
                  <th className="py-3.5 px-6">User</th>
                  <th className="py-3.5 px-6">Provider</th>
                  <th className="py-3.5 px-6">Role</th>
                  <th className="py-3.5 px-6">Status</th>
                  <th className="py-3.5 px-6">Joined Date</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 font-bold flex items-center justify-center shrink-0">
                          {u.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-bold text-zinc-900 dark:text-zinc-100">{u.name}</p>
                          <p className="text-[11px] text-zinc-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span className={cn(
                        'px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider',
                        u.provider === 'google' ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                      )}>
                        {u.provider}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-semibold text-zinc-800 dark:text-zinc-200">
                      {u.role}
                    </td>
                    <td className="py-4 px-6">
                      <span className={cn(
                        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold',
                        u.status === 'Active' ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400' : 'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400'
                      )}>
                        <span className={cn('w-1.5 h-1.5 rounded-full', u.status === 'Active' ? 'bg-emerald-500' : 'bg-red-500')} />
                        {u.status}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-zinc-500 font-mono">
                      {u.joined}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(u.id)}
                        className="p-1.5 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                        title="Delete User"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB CONTENT: ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="space-y-8">
          {/* Traffic Sources & Popular Pages Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Traffic Sources */}
            <div className="bg-white dark:bg-zinc-900 p-6 sm:p-8 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-6">
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                  <Globe className="w-5 h-5 text-red-600" />
                  Traffic Acquisition Sources
                </h3>
                <p className="text-xs text-zinc-500">Where visitors originate when accessing PDFCraft tools.</p>
              </div>

              <div className="space-y-4">
                {[
                  { source: 'Google Organic Search', visits: '48,290 visits', pct: 48, color: 'bg-red-600' },
                  { source: 'Direct URL Navigation', visits: '28,140 visits', pct: 28, color: 'bg-blue-600' },
                  { source: 'Vercel Deployment / Shared URLs', visits: '14,050 visits', pct: 14, color: 'bg-emerald-600' },
                  { source: 'GitHub & Social Referrals', visits: '9,820 visits', pct: 10, color: 'bg-purple-600' },
                ].map((item, idx) => (
                  <div key={idx} className="space-y-1.5 bg-zinc-50 dark:bg-zinc-800/50 p-4 rounded-2xl border border-zinc-100 dark:border-zinc-800">
                    <div className="flex justify-between items-center text-xs font-bold">
                      <span className="text-zinc-800 dark:text-zinc-200">{item.source}</span>
                      <span className="text-zinc-500 font-normal">{item.visits} ({item.pct}%)</span>
                    </div>
                    <div className="w-full h-2 bg-zinc-200 dark:bg-zinc-700 rounded-full overflow-hidden">
                      <div className={cn('h-full rounded-full', item.color)} style={{ width: `${item.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Popular Pages */}
            <div className="bg-white dark:bg-zinc-900 p-6 sm:p-8 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-6">
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-red-600" />
                  Popular Pages & Routes
                </h3>
                <p className="text-xs text-zinc-500">Most visited tool routes and page view counts.</p>
              </div>

              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {[
                  { route: '/compress', name: 'Compress PDF', views: '42,180 views', avgTime: '1m 24s' },
                  { route: '/merge', name: 'Merge PDF', views: '38,410 views', avgTime: '2m 10s' },
                  { route: '/pdf-to-jpg', name: 'PDF to JPG', views: '29,650 views', avgTime: '1m 45s' },
                  { route: '/split', name: 'Split PDF', views: '24,320 views', avgTime: '1m 12s' },
                  { route: '/edit', name: 'Edit PDF (OCR)', views: '19,840 views', avgTime: '3m 05s' },
                  { route: '/security', name: 'Security & Password', views: '12,400 views', avgTime: '0m 52s' },
                ].map((page, idx) => (
                  <div key={idx} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 font-mono">
                        {page.route} <span className="font-sans font-normal text-zinc-500 ml-1">({page.name})</span>
                      </p>
                      <p className="text-[10px] text-zinc-400">Avg session duration: {page.avgTime}</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 shrink-0">
                      {page.views}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
