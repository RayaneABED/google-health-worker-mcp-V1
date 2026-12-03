// The owner's phone app, served by the Worker itself so it can be added to the
// iPhone home screen and open full screen:
//
//   GET    /app/:key                       the app shell (HTML)
//   GET    /app/:key/manifest.webmanifest  home-screen manifest
//   GET    /app/:key/reconnect             → Google consent (weekly reconnect)
//   GET    /app/assets/:file               app code, styles, map library (public, immutable)
//   GET    /app/icons/:file                icons (public)
//   GET    /api/:key/state                 every document (runs without GPS points) + flags
//   GET    /api/:key/doc?path=…            one document (e.g. a run with its points)
//   PUT    /api/:key/doc                   { path, data } replace one document
//   DELETE /api/:key/doc?path=…            delete one document
//   GET    /api/:key/dashboard             Fitbit / Google Health snapshot
//   GET    /api/:key/route/:id             GPS track of one Fitbit exercise (TCX)
//   GET    /api/:key/hr?from=…&to=…        watch heart rate during a window (≤ 6 h)
//   GET    /api/:key/hrday?date=…          heart rate minute by minute for one day
//   POST   /api/:key/ai                    { prompt, tier } → Claude (needs ANTHROPIC_API_KEY)
//
// `key` is derived from MCP_SHARED_SECRET (see appKey), so the app link never
// exposes the MCP secret itself.
import type { Context, Hono } from 'hono';
import { z } from 'zod';
import { timingSafeEqual } from '../auth/guard';
import type { Env } from '../env';
import { GoogleClient } from '../providers/google/client';
import { buildDashboard, parisToday } from '../tools/read/dashboard';
import { downsample, parseTcx } from '../tools/read/raw';
import { DocError } from './docs';
import { ICONS } from './icons';
import { APP_ASSETS, APP_HTML } from './page';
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
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com data:',
  "img-src 'self' data: blob: https://tile.openstreetmap.org",
  "connect-src 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join('; ');

const MODELS: Record<string, string> = {
  quick: 'claude-haiku-5-5',
  default: 'claude-sonnet-5-5',
};

const TYPES: Record<string, string> = {
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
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

  app.get('/app/assets/:file', (c) => {
    const file = c.req.param('file');
    const body = APP_ASSETS[file];
    if (body === undefined) return c.text('not found', 404);
    const ext = file.split('.').pop() ?? '';
    return new Response(body, {
      headers: {
        'Content-Type': TYPES[ext] ?? 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  });

  app.get('/app/:key', async (c) => {
    if (!(await keyOk(c))) return c.text('Lien invalide', 401);
    const html = APP_HTML.replaceAll('__APP_KEY__', c.req.param('key'));
    return new Response(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Content-Security-Policy': CSP,
        'Referrer-Policy': 'no-referrer',
        'Permissions-Policy': 'geolocation=(self), screen-wake-lock=(self)',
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
        background_color: '#070912',
        theme_color: '#070912',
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
    const docs = await appStore(c.env).all(true);
    return c.json({ docs, ai: Boolean(c.env.ANTHROPIC_API_KEY), now: new Date().toISOString() });
  });

  app.get('/api/:key/doc', async (c) => {
    try {
      const doc = await appStore(c.env).get(c.req.query('path') ?? '');
      return doc === null || doc === undefined
        ? c.json({ error: 'not_found' }, 404)
        : c.json({ doc });
    } catch (err) {
      return storeError(c, err);
    }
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
    const days = Math.min(120, Math.max(7, Number(c.req.query('days')) || 35));
    const q = c.req.query('today') ?? '';
    const end = /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : parisToday();
    const cacheKey = `app_dash2:${days}:${end}`;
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

  app.get('/api/:key/route/:id', async (c) => {
    const id = c.req.param('id');
    if (!/^[0-9]{1,30}$/.test(id)) return c.json({ error: 'bad_request' }, 400);
    const cacheKey = `app_route:${id}`;
    const hit = await c.env.CACHE.get(cacheKey);
    if (hit) return c.body(hit, 200, { 'Content-Type': 'application/json' });
    try {
      const xml = await new GoogleClient(c.env).requestText({
        path: `/v4/users/me/dataTypes/exercise/dataPoints/${id}:exportExerciseTcx`,
      });
      const text = JSON.stringify(compactTrack(id, xml));
      await c.env.CACHE.put(cacheKey, text, { expirationTtl: 60 * 60 * 24 * 30 });
      return c.body(text, 200, { 'Content-Type': 'application/json' });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return c.json({ error: 'google_error', message: message.slice(0, 200) }, 502);
    }
  });

  app.get('/api/:key/hr', async (c) => {
    const from = Date.parse(c.req.query('from') ?? '');
    const to = Date.parse(c.req.query('to') ?? '');
    if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to - from > 6 * 3_600_000)
      return c.json({ error: 'bad_request' }, 400);
    const cacheKey = `app_hr:${from}:${to}`;
    const hit = await c.env.CACHE.get(cacheKey);
    if (hit) return c.body(hit, 200, { 'Content-Type': 'application/json' });
    try {
      const raw = await new GoogleClient(c.env).requestJson(HrList, {
        path: '/v4/users/me/dataTypes/heart-rate/dataPoints',
        query: { pageSize: 10000 },
      });
      const text = JSON.stringify({
        from: new Date(from).toISOString(),
        points: hrWindow(raw.dataPoints ?? [], from, to),
      });
      await c.env.CACHE.put(cacheKey, text, { expirationTtl: 600 });
      return c.body(text, 200, { 'Content-Type': 'application/json' });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return c.json({ error: 'google_error', message: message.slice(0, 200) }, 502);
    }
  });

  app.get('/api/:key/hrday', async (c) => {
    const date = c.req.query('date') ?? '';
    const today = parisToday();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today)
      return c.json({ error: 'bad_request' }, 400);
    const cacheKey = `app_hrday:${date}`;
    if (c.req.query('fresh') !== '1') {
      const hit = await c.env.CACHE.get(cacheKey);
      if (hit) return c.body(hit, 200, { 'Content-Type': 'application/json' });
    }
    const [y, m, d] = date.split('-').map(Number) as [number, number, number];
    const start = Date.UTC(y, m - 1, d) - parisOffsetSec(y, m, d) * 1000;
    const next = new Date(Date.UTC(y, m - 1, d + 1));
    const end =
      Date.UTC(next.getUTCFullYear(), next.getUTCMonth(), next.getUTCDate()) -
      parisOffsetSec(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate()) * 1000;
    const client = new GoogleClient(c.env);
    const roll = (a: number, b: number, win: string) =>
      client.requestJson(HrRollup, {
        path: '/v4/users/me/dataTypes/heart-rate/dataPoints:rollUp',
        method: 'POST',
        json: {
          range: { startTime: new Date(a).toISOString(), endTime: new Date(b).toISOString() },
          windowSize: win,
        },
      });
    try {
      const step = (end - start) / 4;
      const parts = await Promise.all(
        [0, 1, 2, 3].map(async (i) => {
          const a = start + i * step;
          const b = Math.min(start + (i + 1) * step, Math.max(start, Date.now()));
          if (b <= a) return [];
          try {
            return (await roll(a, b, '60s')).rollupDataPoints ?? [];
          } catch {
            return (await roll(a, b, '120s')).rollupDataPoints ?? [];
          }
        }),
      );
      const points = hrMinutes(parts.flat(), start);
      const text = JSON.stringify({ date, start: new Date(start).toISOString(), points });
      await c.env.CACHE.put(cacheKey, text, { expirationTtl: date < today ? 86_400 : 120 });
      return c.body(text, 200, { 'Content-Type': 'application/json' });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return c.json({ error: 'google_error', message: message.slice(0, 200) }, 502);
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
        max_tokens: 900,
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

/** TCX → { id, start, track: [lat, lon, sec, alt, hr, dist][], laps } for the app's maps. */
export function compactTrack(id: string, xml: string) {
  const { points, laps } = parseTcx(xml);
  const t0 = points.find((p) => p.t)?.t;
  const base = t0 ? Date.parse(t0) : Number.NaN;
  const track = downsample(points, 1500).map((p) => [
    p.lat ?? null,
    p.lon ?? null,
    p.t && !Number.isNaN(base) ? Math.round((Date.parse(p.t) - base) / 1000) : null,
    p.alt ?? null,
    p.hr ?? null,
    p.dist ?? null,
  ]);
  return { id, start: t0 ?? null, track, laps };
}

const HrList = z.object({ dataPoints: z.array(z.record(z.string(), z.unknown())).optional() });
const HrRollup = z.object({
  rollupDataPoints: z.array(z.record(z.string(), z.unknown())).optional(),
});

/** Rolled-up heart rate as [minute of the day, average, min, max], sorted. */
export function hrMinutes(
  points: Rec[],
  dayStart: number,
): Array<[number, number, number, number]> {
  const out: Array<[number, number, number, number]> = [];
  for (const p of points) {
    const hr = rec(p.heartRate) ? p.heartRate : undefined;
    const t = typeof p.startTime === 'string' ? Date.parse(p.startTime) : Number.NaN;
    if (!hr || !Number.isFinite(t)) continue;
    const avg = n(hr.beatsPerMinuteAvg);
    if (!(avg > 0)) continue;
    const lo = n(hr.beatsPerMinuteMin);
    const hi = n(hr.beatsPerMinuteMax);
    out.push([
      Math.round((t - dayStart) / 60_000),
      Math.round(avg),
      Number.isFinite(lo) ? lo : Math.round(avg),
      Number.isFinite(hi) ? hi : Math.round(avg),
    ]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

type Rec = Record<string, unknown>;
const rec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const n = (v: unknown) =>
  typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : Number.NaN;

/** Paris UTC offset in seconds on a given civil date (fallback when Google gives no offset). */
function parisOffsetSec(y: number, m: number, d: number): number {
  const h = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris',
    hour: '2-digit',
    hour12: false,
  }).format(new Date(Date.UTC(y, m - 1, d, 12)));
  return (Number(h) - 12) * 3600;
}

/** Instant (ms) of a heart-rate sample: physical time when present, else civil time. */
export function sampleMs(st: Rec): number {
  if (typeof st.physicalTime === 'string') return Date.parse(st.physicalTime);
  const civ = rec(st.civilTime) ? st.civilTime : undefined;
  const date = civ && rec(civ.date) ? civ.date : undefined;
  if (!date) return Number.NaN;
  const time = civ && rec(civ.time) ? civ.time : {};
  const [y, m, d] = [n(date.year), n(date.month), n(date.day)];
  const off =
    typeof st.utcOffset === 'string' && /^-?\d+(\.\d+)?s$/.test(st.utcOffset)
      ? Number(st.utcOffset.slice(0, -1))
      : parisOffsetSec(y, m, d);
  const sec = (n(time.hours) || 0) * 3600 + (n(time.minutes) || 0) * 60 + (n(time.seconds) || 0);
  return Date.UTC(y, m - 1, d) + (sec - off) * 1000;
}

/** Heart-rate samples inside [from, to] as [seconds since from, bpm], sorted. */
export function hrWindow(points: Rec[], from: number, to: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const p of points) {
    const hr = rec(p.heartRate) ? p.heartRate : undefined;
    if (!hr || !rec(hr.sampleTime)) continue;
    const t = sampleMs(hr.sampleTime);
    const bpm = n(hr.beatsPerMinute);
    if (Number.isFinite(t) && t >= from && t <= to && bpm > 0)
      out.push([Math.round((t - from) / 1000), bpm]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

function storeError(c: Ctx, err: unknown) {
  const e = err as Error & { code?: string; status?: number };
  const bad = err instanceof DocError || e.status === 400;
  return c.json({ error: e.code ?? 'store_error', message: e.message }, bad ? 400 : 500);
}
