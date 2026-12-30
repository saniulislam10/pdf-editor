import crypto from 'crypto';
import fs from 'fs';
import { db, dbPath } from './db';

export const ALLOWED_TOOLS = new Set([
  'compress',
  'merge',
  'split',
  'remove',
  'edit',
  'rotate',
  'convert',
  'pdf-to-jpg',
  'watermark',
  'security',
]);

export const TOOL_LABELS: Record<string, string> = {
  compress: 'Compress PDF',
  merge: 'Merge PDF',
  split: 'Split PDF',
  remove: 'Remove Pages',
  edit: 'Edit PDF',
  rotate: 'Rotate PDF',
  convert: 'JPG to PDF',
  'pdf-to-jpg': 'PDF to JPG',
  watermark: 'Watermark',
  security: 'Security',
};

export const ROUTE_LABELS: Record<string, string> = {
  '/': 'Home Page',
  '/compress': 'Compress PDF',
  '/merge': 'Merge PDF',
  '/split': 'Split PDF',
  '/remove': 'Remove Pages',
  '/edit': 'Edit PDF',
  '/rotate': 'Rotate PDF',
  '/convert': 'JPG to PDF',
  '/pdf-to-jpg': 'PDF to JPG',
  '/watermark': 'Watermark',
  '/security': 'Security & Password',
  '/account': 'My Account',
};

export function sanitizeRoutePath(rawPath: unknown): string | null {
  if (typeof rawPath !== 'string') return null;
  let pathOnly = rawPath.split('?')[0].split('#')[0].trim();
  if (!pathOnly.startsWith('/')) pathOnly = '/' + pathOnly;
  pathOnly = pathOnly.replace(/\/+/g, '/');
  if (pathOnly.length > 1 && pathOnly.endsWith('/')) {
    pathOnly = pathOnly.slice(0, -1);
  }
  pathOnly = pathOnly.toLowerCase();
  if (pathOnly.length > 120) return null;
  if (!/^\/[a-z0-9\-_\/]*$/.test(pathOnly)) return null;
  return pathOnly || '/';
}

export function classifyTrafficSource(
  referrerRaw: unknown,
  utmSourceRaw: unknown,
  currentHost?: string
): { source: string; referrer: string | null } {
  const utm = typeof utmSourceRaw === 'string' ? utmSourceRaw.trim().toLowerCase().slice(0, 60) : '';
  const ref = typeof referrerRaw === 'string' ? referrerRaw.trim().slice(0, 300) : '';

  if (utm) {
    if (utm.includes('google')) return { source: 'Google Search / Campaign', referrer: ref || null };
    if (utm.includes('github')) return { source: 'GitHub Referral', referrer: ref || null };
    if (/(twitter|x\.com|facebook|linkedin|reddit|instagram|youtube|tiktok)/.test(utm)) {
      return { source: 'Social Referrals', referrer: ref || null };
    }
    const cleanUtm = utm.replace(/[^a-z0-9._\- ]/g, '').trim();
    if (cleanUtm) {
      return { source: `Campaign: ${cleanUtm}`, referrer: ref || null };
    }
  }

  if (!ref) {
    return { source: 'Direct URL Navigation', referrer: null };
  }

  try {
    const parsed = new URL(ref);
    const refHost = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const normalizedCurrent = (currentHost || '').toLowerCase().split(':')[0].replace(/^www\./, '');

    if (!refHost || (normalizedCurrent && refHost === normalizedCurrent)) {
      return { source: 'Direct URL Navigation', referrer: null };
    }
    if (refHost === 'google.com' || refHost.startsWith('google.') || refHost.endsWith('.google.com')) {
      return { source: 'Google Organic Search', referrer: refHost };
    }
    if (/(bing\.com|duckduckgo\.com|search\.yahoo\.com|search\.brave\.com|yandex\.)/.test(refHost)) {
      return { source: 'Search Engines', referrer: refHost };
    }
    if (refHost === 'github.com' || refHost.endsWith('.github.com')) {
      return { source: 'GitHub Referral', referrer: refHost };
    }
    if (/(twitter\.com|x\.com|t\.co|facebook\.com|l\.facebook\.com|linkedin\.com|reddit\.com|instagram\.com|youtube\.com)/.test(refHost)) {
      return { source: 'Social Referrals', referrer: refHost };
    }
    return { source: refHost, referrer: refHost };
  } catch {
    return { source: 'Direct URL Navigation', referrer: null };
  }
}

export function recordPageView(params: {
  path: string;
  source: string;
  referrer: string | null;
  visitorId: string | null;
  userId: string | null;
}): string {
  const id = 'pv_' + crypto.randomBytes(12).toString('hex');
  const now = Date.now();
  db.prepare(`
    INSERT INTO page_views (id, path, source, referrer, visitor_id, user_id, duration_ms, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?)
  `).run(id, params.path, params.source, params.referrer, params.visitorId, params.userId, now);
  return id;
}

export function updatePageViewDuration(id: string, durationMs: number): boolean {
  if (!/^pv_[a-f0-9]{24}$/.test(id)) return false;
  const clamped = Math.max(0, Math.min(Math.round(durationMs), 3600000));
  const result = db
    .prepare('UPDATE page_views SET duration_ms = MAX(duration_ms, ?) WHERE id = ?')
    .run(clamped, id);
  return result.changes > 0;
}

export function recordToolEvent(params: {
  userId: string | null;
  tool: string;
  action: string;
  fileName: string | null;
  originalBytes: number;
  outputBytes: number;
  durationMs: number;
}): string {
  const id = 'te_' + crypto.randomBytes(12).toString('hex');
  const now = Date.now();
  const safeOrig = Math.max(0, Math.min(Math.round(params.originalBytes), 2_000_000_000));
  const safeOut = Math.max(0, Math.min(Math.round(params.outputBytes), 2_000_000_000));
  // Record real byte reduction only when output is actually smaller than input on reduction-oriented tools
  const bytesSaved =
    params.tool === 'compress' && safeOrig > 0 && safeOut > 0 && safeOut < safeOrig
      ? safeOrig - safeOut
      : 0;
  const safeDuration = Math.max(0, Math.min(Math.round(params.durationMs), 600_000));

  db.prepare(`
    INSERT INTO tool_events (id, user_id, tool, action, file_name, original_bytes, output_bytes, bytes_saved, duration_ms, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    params.userId,
    params.tool,
    params.action,
    params.fileName,
    safeOrig,
    safeOut,
    bytesSaved,
    safeDuration,
    now
  );

  return id;
}

export function getAdminDashboardStats() {
  const now = Date.now();
  const last24h = now - 24 * 60 * 60 * 1000;
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();

  const totalUsersRow = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  const newUsers24hRow = db
    .prepare('SELECT COUNT(*) as count FROM users WHERE created_at >= ?')
    .get(last24h) as { count: number };
  const activeSessionsRow = db
    .prepare('SELECT COUNT(*) as count FROM sessions WHERE expires_at > ?')
    .get(now) as { count: number };

  const pdfsTodayRow = db
    .prepare('SELECT COUNT(*) as count FROM tool_events WHERE created_at >= ?')
    .get(todayMs) as { count: number };
  const toolTotalsRow = db
    .prepare(`
      SELECT
        COUNT(*) as totalEvents,
        COALESCE(SUM(bytes_saved), 0) as totalBytesSaved,
        COALESCE(AVG(NULLIF(duration_ms, 0)), 0) as avgDurationMs
      FROM tool_events
    `)
    .get() as { totalEvents: number; totalBytesSaved: number; avgDurationMs: number };

  const totalPageViewsRow = db
    .prepare('SELECT COUNT(*) as count FROM page_views')
    .get() as { count: number };

  const recentActivity = db
    .prepare(`
      SELECT
        te.id,
        te.tool,
        te.action,
        te.file_name,
        te.original_bytes,
        te.output_bytes,
        te.bytes_saved,
        te.duration_ms,
        te.created_at,
        u.name as user_name,
        u.email as user_email
      FROM tool_events te
      LEFT JOIN users u ON te.user_id = u.id
      ORDER BY te.created_at DESC
      LIMIT 12
    `)
    .all() as Array<{
    id: string;
    tool: string;
    action: string;
    file_name: string | null;
    original_bytes: number;
    output_bytes: number;
    bytes_saved: number;
    duration_ms: number;
    created_at: number;
    user_name: string | null;
    user_email: string | null;
  }>;

  const recentSignups = db
    .prepare(`
      SELECT id, name, email, provider, role, status, created_at
      FROM users
      ORDER BY created_at DESC
      LIMIT 5
    `)
    .all() as Array<{
    id: string;
    name: string;
    email: string;
    provider: string;
    role: string;
    status: string;
    created_at: number;
  }>;

  const toolShareRaw = db
    .prepare(`
      SELECT tool, COUNT(*) as count
      FROM tool_events
      GROUP BY tool
      ORDER BY count DESC
      LIMIT 8
    `)
    .all() as Array<{ tool: string; count: number }>;

  const totalToolCount = toolTotalsRow.totalEvents;
  const toolShare = toolShareRaw.map((row) => ({
    tool: row.tool,
    label: TOOL_LABELS[row.tool] || row.tool,
    count: row.count,
    pct: totalToolCount > 0 ? Math.round((row.count / totalToolCount) * 100) : 0,
  }));

  let dbSizeBytes = 0;
  try {
    dbSizeBytes = fs.statSync(dbPath).size;
  } catch {
    dbSizeBytes = 0;
  }

  return {
    summary: {
      totalUsers: totalUsersRow.count,
      newUsers24h: newUsers24hRow.count,
      activeSessions: activeSessionsRow.count,
      pdfsProcessedToday: pdfsTodayRow.count,
      totalPdfsProcessed: toolTotalsRow.totalEvents,
      totalBytesSaved: toolTotalsRow.totalBytesSaved,
      avgProcessingMs: Math.round(toolTotalsRow.avgDurationMs || 0),
      totalPageViews: totalPageViewsRow.count,
    },
    system: {
      uptimeSeconds: Math.round(process.uptime()),
      dbSizeBytes,
      nodeVersion: process.version,
      tableCounts: {
        users: totalUsersRow.count,
        sessions: activeSessionsRow.count,
        pageViews: totalPageViewsRow.count,
        toolEvents: toolTotalsRow.totalEvents,
      },
    },
    recentActivity: recentActivity.map((row) => ({
      id: row.id,
      tool: row.tool,
      toolLabel: TOOL_LABELS[row.tool] || row.tool,
      action: row.action,
      fileName: row.file_name,
      originalBytes: row.original_bytes,
      outputBytes: row.output_bytes,
      bytesSaved: row.bytes_saved,
      durationMs: row.duration_ms,
      createdAt: row.created_at,
      userName: row.user_name || 'Guest',
      userEmail: row.user_email || null,
    })),
    recentSignups,
    toolShare,
  };
}

export function getAdminUsers(search?: string) {
  const now = Date.now();
  const trimmed = (search || '').trim();

  const baseQuery = `
    SELECT
      u.id,
      u.name,
      u.email,
      u.avatar_url,
      u.provider,
      u.role,
      u.status,
      u.last_login_at,
      u.created_at,
      (SELECT COUNT(*) FROM tool_events te WHERE te.user_id = u.id) as operations_count,
      (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > ?) as active_sessions
    FROM users u
  `;

  if (trimmed) {
    const pattern = `%${trimmed}%`;
    return db
      .prepare(`${baseQuery} WHERE u.name LIKE ? OR u.email LIKE ? ORDER BY u.created_at DESC`)
      .all(now, pattern, pattern);
  }

  return db.prepare(`${baseQuery} ORDER BY u.created_at DESC`).all(now);
}

export function updateUserStatus(userId: string, status: 'active' | 'suspended', actorUserId: string) {
  if (userId === actorUserId && status === 'suspended') {
    throw new Error('You cannot suspend your own administrator account.');
  }

  const existing = db.prepare('SELECT id FROM users WHERE id = ?').get(userId) as { id: string } | undefined;
  if (!existing) {
    return null;
  }

  const now = Date.now();
  const tx = db.transaction(() => {
    db.prepare('UPDATE users SET status = ?, updated_at = ? WHERE id = ?').run(status, now, userId);
    if (status === 'suspended') {
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
    }
  });
  tx();

  return db
    .prepare('SELECT id, name, email, avatar_url, provider, role, status, last_login_at, created_at FROM users WHERE id = ?')
    .get(userId);
}

export function deleteUserById(userId: string, actorUserId: string) {
  if (userId === actorUserId) {
    throw new Error('You cannot delete your own administrator account.');
  }

  const existing = db.prepare('SELECT id FROM users WHERE id = ?').get(userId) as { id: string } | undefined;
  if (!existing) {
    return false;
  }

  const tx = db.transaction(() => {
    db.prepare('UPDATE page_views SET user_id = NULL WHERE user_id = ?').run(userId);
    db.prepare('UPDATE tool_events SET user_id = NULL WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM password_resets WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  });
  tx();

  return true;
}

export function getAdminAnalytics(daysInput: number) {
  const days = daysInput === 7 || daysInput === 90 ? daysInput : 30;
  const now = new Date();
  const startDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
  const sinceMs = startDay.getTime();

  const summaryRow = db
    .prepare(`
      SELECT
        COUNT(*) as totalPageViews,
        COUNT(DISTINCT COALESCE(visitor_id, user_id, id)) as uniqueVisitors,
        COALESCE(AVG(NULLIF(duration_ms, 0)), 0) as avgDurationMs
      FROM page_views
      WHERE created_at >= ?
    `)
    .get(sinceMs) as { totalPageViews: number; uniqueVisitors: number; avgDurationMs: number };

  const toolRunSummary = db
    .prepare('SELECT COUNT(*) as totalToolRuns FROM tool_events WHERE created_at >= ?')
    .get(sinceMs) as { totalToolRuns: number };

  const trafficSourcesRaw = db
    .prepare(`
      SELECT source, COUNT(*) as visits
      FROM page_views
      WHERE created_at >= ?
      GROUP BY source
      ORDER BY visits DESC
      LIMIT 10
    `)
    .all(sinceMs) as Array<{ source: string; visits: number }>;

  const totalVisits = summaryRow.totalPageViews;
  const trafficSources = trafficSourcesRaw.map((row) => ({
    source: row.source,
    visits: row.visits,
    pct: totalVisits > 0 ? Math.round((row.visits / totalVisits) * 100) : 0,
  }));

  const popularPagesRaw = db
    .prepare(`
      SELECT
        path,
        COUNT(*) as views,
        COUNT(DISTINCT COALESCE(visitor_id, user_id, id)) as uniqueVisitors,
        COALESCE(AVG(NULLIF(duration_ms, 0)), 0) as avgDurationMs
      FROM page_views
      WHERE created_at >= ?
      GROUP BY path
      ORDER BY views DESC
      LIMIT 15
    `)
    .all(sinceMs) as Array<{ path: string; views: number; uniqueVisitors: number; avgDurationMs: number }>;

  const popularPages = popularPagesRaw.map((row) => ({
    route: row.path,
    name: ROUTE_LABELS[row.path] || row.path,
    views: row.views,
    uniqueVisitors: row.uniqueVisitors,
    avgDurationMs: Math.round(row.avgDurationMs || 0),
  }));

  const toolPerformanceRaw = db
    .prepare(`
      SELECT
        tool,
        COUNT(*) as runs,
        COALESCE(AVG(NULLIF(duration_ms, 0)), 0) as avgDurationMs,
        COALESCE(SUM(bytes_saved), 0) as totalBytesSaved
      FROM tool_events
      WHERE created_at >= ?
      GROUP BY tool
      ORDER BY runs DESC
    `)
    .all(sinceMs) as Array<{ tool: string; runs: number; avgDurationMs: number; totalBytesSaved: number }>;

  const toolPerformance = toolPerformanceRaw.map((row) => ({
    tool: row.tool,
    label: TOOL_LABELS[row.tool] || row.tool,
    runs: row.runs,
    avgDurationMs: Math.round(row.avgDurationMs || 0),
    totalBytesSaved: row.totalBytesSaved,
  }));

  // Daily trend (last 14 days shown cleanly when days >= 14, or all 7 days)
  const trendDays = days === 7 ? 7 : 14;
  const trendStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (trendDays - 1));
  const trendSinceMs = trendStart.getTime();

  const dailyViewsRaw = db
    .prepare(`
      SELECT strftime('%Y-%m-%d', created_at / 1000, 'unixepoch', 'localtime') as day, COUNT(*) as count
      FROM page_views
      WHERE created_at >= ?
      GROUP BY day
    `)
    .all(trendSinceMs) as Array<{ day: string; count: number }>;

  const dailyToolsRaw = db
    .prepare(`
      SELECT strftime('%Y-%m-%d', created_at / 1000, 'unixepoch', 'localtime') as day, COUNT(*) as count
      FROM tool_events
      WHERE created_at >= ?
      GROUP BY day
    `)
    .all(trendSinceMs) as Array<{ day: string; count: number }>;

  const viewsMap = new Map(dailyViewsRaw.map((r) => [r.day, r.count]));
  const toolsMap = new Map(dailyToolsRaw.map((r) => [r.day, r.count]));

  const dailyTrend: Array<{ date: string; pageViews: number; toolEvents: number }> = [];
  for (let i = 0; i < trendDays; i++) {
    const d = new Date(trendStart.getFullYear(), trendStart.getMonth(), trendStart.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const key = `${yyyy}-${mm}-${dd}`;
    dailyTrend.push({
      date: key,
      pageViews: viewsMap.get(key) || 0,
      toolEvents: toolsMap.get(key) || 0,
    });
  }

  return {
    days,
    summary: {
      totalPageViews: summaryRow.totalPageViews,
      uniqueVisitors: summaryRow.uniqueVisitors,
      avgDurationMs: Math.round(summaryRow.avgDurationMs || 0),
      totalToolRuns: toolRunSummary.totalToolRuns,
    },
    trafficSources,
    popularPages,
    toolPerformance,
    dailyTrend,
  };
}
