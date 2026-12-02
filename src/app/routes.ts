// The owner's phone app, served by the Worker itself so it can be added to the
// iPhone home screen and open full screen:
//
//   GET    /app/:key                       the app (HTML)
//   GET    /app/:key/manifest.webmanifest  home-screen manifest
//   GET    /app/:key/reconnect             → Google consent (weekly reconnect)
//   GET    /app/icons/:file                icons (public)
//   GET    /api/:key/state                 every document + feature flags
//   PUT    /api/:key/doc                   { path, data } replace one document
//   DELETE /api/:key/doc?path=…            delete one document
//   GET    /api/:key/dashboard             Fitbit / Google Health snapshot
//   POST   /api/:key/ai                    { prompt, tier } → Claude (needs ANTHROPIC_API_KEY)
//
// `key` is derived from MCP_SHARED_SECRET (see appKey), so the app link never
// exposes the MCP secret itself.
import type { Context, Hono } from 'hono';
import { timingSafeEqual } from '../auth/guard';
import type { Env } from '../env';
import { GoogleClient } from '../providers/google/client';
import { buildDashboard, parisToday } from '../tools/read/dashboard';
import { DocError } from './docs';
import { ICONS } from './icons';
import { APP_HTML } from './page';
import { appStore } from './store';

type Ctx = Context<{ Bindings: Env }>;

/** 32 hex chars: SHA-256 of "<MCP_SHARED_SECRET>:app". */
export async function appKey(secret: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${secret}:app`));
  return [...new Uint8Array(digest)]
    .slice(0, 16)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function keyOk(c: Ctx): Promise<boolean> {
  const given = c.req.param('key');
  const secret = c.env.MCP_SHARED_SECRET;
  if (!given || !secret) return false;
  return timingSafeEqual(given, await appKey(secret));
}

const CSP = [
  "default-src 'self'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com data:',
  "img-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join('; ');

const MODELS: Record<string, string> = {
  quick: 'claude-haiku-5-5',
  default: 'claude-sonnet-5-5',
};

export function registerAppRoutes(app: Hono<{ Bindings: Env }>): void {
  app.get('/app/icons/:file', (c) => {
    const b64 = ICONS[c.req.param('file')];
    if (!b64) return c.text('not found', 404);
    const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
    return new Response(bytes, {
      headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=604800' },
    });
  });

  app.get('/app/:key', async (c) => {
    if (!(await keyOk(c))) return c.text('Lien invalide', 401);
    const html = APP_HTML.replaceAll('__APP_KEY__', c.req.param('key'));
    return new Response(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Content-Security-Policy': CSP,
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  });

  app.get('/app/:key/manifest.webmanifest', async (c) => {
    if (!(await keyOk(c))) return c.text('Lien invalide', 401);
    const key = c.req.param('key');
    return c.json(
      {
        name: 'Programme',
        short_name: 'Programme',
        start_url: `/app/${key}`,
        scope: `/app/${key}`,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0A0D11',
        theme_color: '#0A0D11',
        lang: 'fr',
        icons: [
          { src: '/app/icons/192.png', sizes: '192x192', type: 'image/png' },
          { src: '/app/icons/512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      200,
      { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-cache' },
    );
  });

  app.get('/app/:key/reconnect', async (c) => {
    if (!(await keyOk(c))) return c.text('Lien invalide', 401);
    return c.redirect(`/oauth/start/${c.env.MCP_SHARED_SECRET}`, 302);
  });

  // ---- data API ----
  app.use('/api/:key/*', async (c, next) => {
    if (!(await keyOk(c))) return c.json({ error: 'unauthorized' }, 401);
    c.header('Cache-Control', 'no-store');
    await next();
  });

  app.get('/api/:key/state', async (c) => {
    const docs = await appStore(c.env).all();
    return c.json({ docs, ai: Boolean(c.env.ANTHROPIC_API_KEY), now: new Date().toISOString() });
  });

  app.put('/api/:key/doc', async (c) => {
    const body = (await c.req.json().catch(() => null)) as {
      path?: unknown;
      data?: unknown;
    } | null;
    try {
      await appStore(c.env).put(String(body?.path ?? ''), body?.data);
      return c.json({ ok: true });
    } catch (err) {
      return storeError(c, err);
    }
  });

  app.delete('/api/:key/doc', async (c) => {
    try {
      await appStore(c.env).delete(c.req.query('path') ?? '');
      return c.json({ ok: true });
    } catch (err) {
      return storeError(c, err);
    }
  });

  app.get('/api/:key/dashboard', async (c) => {
    const days = Math.min(60, Math.max(7, Number(c.req.query('days')) || 35));
    const q = c.req.query('today') ?? '';
    const end = /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : parisToday();
    const cacheKey = `app_dash:${days}:${end}`;
    if (c.req.query('fresh') !== '1') {
      const hit = await c.env.CACHE.get(cacheKey);
      if (hit) return c.body(hit, 200, { 'Content-Type': 'application/json' });
    }
    try {
      const out = await buildDashboard(c.env, new GoogleClient(c.env), days, end);
      const text = JSON.stringify(out);
      await c.env.CACHE.put(cacheKey, text, { expirationTtl: 120 });
      return c.body(text, 200, { 'Content-Type': 'application/json' });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const reconnect = /invalid_grant|reconnect|refresh token|not connected/i.test(message);
      return c.json(
        { error: reconnect ? 'not_connected' : 'google_error', message: message.slice(0, 200) },
        reconnect ? 409 : 502,
      );
    }
  });

  app.post('/api/:key/ai', async (c) => {
    const apiKey = c.env.ANTHROPIC_API_KEY;
    if (!apiKey) return c.json({ error: 'ai_disabled' }, 501);
    const body = (await c.req.json().catch(() => null)) as {
      prompt?: unknown;
      tier?: unknown;
    } | null;
    const prompt = typeof body?.prompt === 'string' ? body.prompt.slice(0, 24_000) : '';
    if (!prompt) return c.json({ error: 'bad_request' }, 400);
    const model = MODELS[String(body?.tier)] ?? MODELS.default;
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model,
        max_tokens: 700,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      content?: Array<{ type: string; text?: string }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      return c.json(
        {
          error: res.status === 429 ? 'rate_limited' : 'ai_error',
          message: data.error?.message ?? '',
        },
        502,
      );
    }
    const text = (data.content ?? [])
      .filter((b) => b.type === 'text')
      .map((b) => b.text ?? '')
      .join('')
      .trim();
    return c.json({ text });
  });
}

function storeError(c: Ctx, err: unknown) {
  const e = err as Error & { code?: string; status?: number };
  const bad = err instanceof DocError || e.status === 400;
  return c.json({ error: e.code ?? 'store_error', message: e.message }, bad ? 400 : 500);
}
