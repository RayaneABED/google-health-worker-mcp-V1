// Browser-based Google OAuth flow served by the Worker itself, so the owner
// can (re)connect from a phone without a developer machine:
//
//   GET /oauth/start/:secret   → redirects to Google's consent screen
//   GET /oauth/callback        → exchanges the code, stores tokens in KV
//   GET /oauth/status/:secret  → JSON connection status (for the app)
//
// While the Google Cloud app stays in "Testing", Google revokes the refresh
// token after 7 days; re-opening /oauth/start/:secret fixes it in ~10 s.
import type { Context, Hono } from 'hono';
import type { Env } from '../env';
import { READ_SCOPES } from '../lib/scopes';
import { timingSafeEqual } from './guard';

const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const STATE_TTL_SEC = 600;
// Google's documented lifetime for refresh tokens of "Testing" apps.
const TESTING_REFRESH_TOKEN_DAYS = 7;

type Ctx = Context<{ Bindings: Env }>;

function secretOk(c: Ctx): boolean {
  const given = c.req.param('secret');
  const expected = c.env.MCP_SHARED_SECRET;
  return Boolean(given && expected && timingSafeEqual(given, expected));
}

function redirectUri(c: Ctx): string {
  return `${new URL(c.req.url).origin}/oauth/callback`;
}

function randomState(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function page(title: string, body: string, status = 200): Response {
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:480px;margin:64px auto;padding:0 24px;line-height:1.5}
h1{font-size:1.4rem}code{background:#eee;padding:2px 6px;border-radius:4px}</style></head>
<body><h1>${title}</h1>${body}</body></html>`;
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}

export function registerOAuthRoutes(app: Hono<{ Bindings: Env }>): void {
  app.get('/oauth/start/:secret', async (c) => {
    if (!secretOk(c)) return c.text('unauthorized', 401);
    if (!c.env.GOOGLE_CLIENT_ID) {
      return page('Configuration incomplète', '<p>GOOGLE_CLIENT_ID manquant.</p>', 500);
    }
    const state = randomState();
    await c.env.TOKENS.put(`oauth_state:${state}`, '1', { expirationTtl: STATE_TTL_SEC });

    const url = new URL(GOOGLE_AUTHORIZE_URL);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('client_id', c.env.GOOGLE_CLIENT_ID);
    url.searchParams.set('redirect_uri', redirectUri(c));
    url.searchParams.set('scope', READ_SCOPES.join(' '));
    // offline + consent forces Google to return a refresh_token every time.
    url.searchParams.set('access_type', 'offline');
    url.searchParams.set('prompt', 'consent');
    url.searchParams.set('state', state);
    // Intentionally NO include_granted_scopes (mixing legacy scopes → 403).
    return c.redirect(url.toString(), 302);
  });

  app.get('/oauth/callback', async (c) => {
    const error = c.req.query('error');
    if (error) {
      return page(
        'Connexion refusée',
        `<p>Google a répondu : <code>${escapeHtml(error)}</code></p>`,
        400,
      );
    }
    const code = c.req.query('code');
    const state = c.req.query('state');
    if (!code || !state) return page('Requête invalide', '<p>Code ou state manquant.</p>', 400);

    const stateKey = `oauth_state:${state}`;
    if (!(await c.env.TOKENS.get(stateKey))) {
      return page(
        'Lien expiré',
        '<p>Relance la connexion depuis l’app (lien valable 10 min).</p>',
        400,
      );
    }
    await c.env.TOKENS.delete(stateKey);

    const res = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri(c),
        client_id: c.env.GOOGLE_CLIENT_ID,
        client_secret: c.env.GOOGLE_CLIENT_SECRET,
      }),
    });
    const text = await res.text();
    if (!res.ok) {
      console.log(`[oauth] token exchange failed: ${res.status} ${text.slice(0, 300)}`);
      return page(
        'Échec de l’échange',
        `<p>HTTP ${res.status}. Réessaie dans un instant.</p>`,
        502,
      );
    }
    const tokens = JSON.parse(text) as {
      access_token: string;
      expires_in: number;
      refresh_token?: string;
      scope?: string;
    };
    if (!tokens.refresh_token) {
      return page(
        'Pas de refresh token',
        '<p>Révoque l’accès sur <code>myaccount.google.com/permissions</code> puis relance la connexion.</p>',
        502,
      );
    }
    const now = Math.floor(Date.now() / 1000);
    await Promise.all([
      c.env.TOKENS.put('access_token', tokens.access_token),
      c.env.TOKENS.put('refresh_token', tokens.refresh_token),
      c.env.TOKENS.put('expires_at', String(now + tokens.expires_in)),
      c.env.TOKENS.put('connected_at', String(now)),
      c.env.TOKENS.put('granted_scopes', tokens.scope ?? ''),
      c.env.TOKENS.delete('auth_error'),
    ]);
    const granted = (tokens.scope ?? '')
      .split(' ')
      .filter((s) => s.includes('googlehealth')).length;
    return page(
      '✓ Fitbit connectée',
      `<p>${granted} autorisations Google Health accordées. Tu peux fermer cette page.</p>`,
    );
  });

  app.get('/oauth/status/:secret', async (c) => {
    if (!secretOk(c)) return c.text('unauthorized', 401);
    const [connectedAt, refresh, scopes, authError] = await Promise.all([
      c.env.TOKENS.get('connected_at'),
      c.env.TOKENS.get('refresh_token'),
      c.env.TOKENS.get('granted_scopes'),
      c.env.TOKENS.get('auth_error'),
    ]);
    const now = Math.floor(Date.now() / 1000);
    const connectedSec = connectedAt ? Number(connectedAt) : undefined;
    const ageDays = connectedSec ? (now - connectedSec) / 86400 : undefined;
    return c.json({
      connected: Boolean(refresh) && !authError,
      connectedAt: connectedSec ? new Date(connectedSec * 1000).toISOString() : null,
      // Only meaningful while the Google app is in "Testing" mode.
      daysLeftIfTesting:
        ageDays === undefined ? null : Math.max(0, TESTING_REFRESH_TOKEN_DAYS - ageDays),
      authError: authError ?? null,
      grantedScopes: (scopes ?? '').split(' ').filter(Boolean),
      reconnectPath: '/oauth/start/<secret>',
    });
  });
}
