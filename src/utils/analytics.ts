const VISITOR_ID_KEY = 'pdfcraft_visitor_id';
const TOKEN_STORAGE_KEY = 'pdfcraft_auth_token';

function getAuthHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  } catch {}
  return headers;
}

export function getOrCreateVisitorId(): string {
  try {
    let existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing && /^[a-zA-Z0-9_\-]{8,64}$/.test(existing)) {
      return existing;
    }
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    existing = 'v_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(VISITOR_ID_KEY, existing);
    return existing;
  } catch {
    return 'v_anon_' + Math.random().toString(36).slice(2, 12);
  }
}

export async function trackPageView(routePath: string): Promise<string | null> {
  try {
    const clean = (routePath || '/').split('?')[0].split('#')[0];
    if (clean === '/admin' || clean.startsWith('/admin/')) {
      return null;
    }

    const params = new URLSearchParams(window.location.search);
    const utmSource = params.get('utm_source') || '';
    const referrer = document.referrer || '';
    const visitorId = getOrCreateVisitorId();

    const res = await fetch('/api/analytics/pageview', {
      method: 'POST',
      headers: getAuthHeaders(),
      credentials: 'include',
      body: JSON.stringify({
        path: clean,
        referrer,
        utmSource,
        visitorId,
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    return typeof data?.id === 'string' ? data.id : null;
  } catch {
    return null;
  }
}

export function trackPageDuration(viewId: string | null, durationMs: number, useBeacon = false): void {
  if (!viewId || !Number.isFinite(durationMs) || durationMs < 200) return;

  const payload = JSON.stringify({
    id: viewId,
    durationMs: Math.round(durationMs),
  });

  try {
    if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'text/plain' });
      navigator.sendBeacon('/api/analytics/pageview/duration', blob);
      return;
    }

    fetch('/api/analytics/pageview/duration', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

export interface ToolEventPayload {
  tool:
    | 'compress'
    | 'merge'
    | 'split'
    | 'remove'
    | 'edit'
    | 'rotate'
    | 'convert'
    | 'pdf-to-jpg'
    | 'watermark'
    | 'security';
  action: string;
  fileName?: string;
  originalBytes?: number;
  outputBytes?: number;
  durationMs?: number;
}

export function trackToolEvent(event: ToolEventPayload): void {
  try {
    fetch('/api/analytics/tool-event', {
      method: 'POST',
      headers: getAuthHeaders(),
      credentials: 'include',
      body: JSON.stringify({
        tool: event.tool,
        action: event.action,
        fileName: event.fileName,
        originalBytes: event.originalBytes ?? 0,
        outputBytes: event.outputBytes ?? 0,
        durationMs: event.durationMs ?? 0,
      }),
    }).catch(() => {});
  } catch {}
}
