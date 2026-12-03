import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { APP_ASSETS, APP_HTML } from '../../src/app/page';
import { appKey, hrMinutes, hrWindow, registerAppRoutes, sampleMs } from '../../src/app/routes';
import { handleStoreRequest } from '../../src/app/store';
import type { Env } from '../../src/env';
import { memStorage } from '../helpers/mem-storage';
import { createMockEnv } from '../helpers/mock-env';

function setup(overrides: Partial<Env> = {}) {
  const st = memStorage();
  const ns = {
    idFromName: () => 'main',
    get: () => ({
      fetch: (url: string, init?: RequestInit) => handleStoreRequest(st, new Request(url, init)),
    }),
  } as unknown as DurableObjectNamespace;
  const env = createMockEnv({}, { APPSTORE: ns, ...overrides });
  const app = new Hono<{ Bindings: Env }>();
  registerAppRoutes(app);
  const req = (path: string, init?: RequestInit) => app.request(path, init, env);
  return { st, env, req };
}

describe('phone app routes', () => {
  it('derives a stable 32-hex key that is not the MCP secret', async () => {
    const k = await appKey('test-shared-secret');
    expect(k).toMatch(/^[0-9a-f]{32}$/);
    expect(k).toBe(await appKey('test-shared-secret'));
    expect(k).not.toContain('test-shared-secret');
  });

  it('serves the app only with the right key, with the key injected', async () => {
    const { req } = setup();
    const key = await appKey('test-shared-secret');
    expect((await req('/app/nope')).status).toBe(401);
    const res = await req(`/app/${key}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(res.headers.get('referrer-policy')).toBe('no-referrer');
    const html = await res.text();
    expect(html).toContain(`/app/${key}/manifest.webmanifest`);
    expect(html).not.toContain('__APP_KEY__');
    expect(html).not.toContain('test-shared-secret');
    const man = (await (await req(`/app/${key}/manifest.webmanifest`)).json()) as Record<
      string,
      unknown
    >;
    expect(man).toMatchObject({ display: 'standalone', start_url: `/app/${key}` });
    const icon = await req('/app/icons/180.png');
    expect(icon.headers.get('content-type')).toBe('image/png');
    expect(new Uint8Array(await icon.arrayBuffer()).slice(1, 4)).toEqual(
      new Uint8Array([80, 78, 71]),
    );
  });

  it('redirects reconnect to the OAuth start without showing the secret in the app', async () => {
    const { req } = setup();
    const key = await appKey('test-shared-secret');
    const res = await req(`/app/${key}/reconnect`);
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/oauth/start/test-shared-secret');
  });

  it('saves and returns documents through the API', async () => {
    const { req } = setup();
    const key = await appKey('test-shared-secret');
    expect((await req('/api/bad/state')).status).toBe(401);
    const put = await req(`/api/${key}/doc`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: 'days/2026-12-02', data: { body: { weight: 115.4 } } }),
    });
    expect(put.status).toBe(200);
    const bad = await req(`/api/${key}/doc`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: 'other/x', data: {} }),
    });
    expect(bad.status).toBe(400);
    const st = (await (await req(`/api/${key}/state`)).json()) as {
      docs: Record<string, unknown>;
      ai: boolean;
    };
    expect(st.docs['days/2026-12-02']).toEqual({ body: { weight: 115.4 } });
    expect(st.ai).toBe(false);
    expect((await req(`/api/${key}/doc?path=days%2F2026-12-02`, { method: 'DELETE' })).status).toBe(
      200,
    );
    const st2 = (await (await req(`/api/${key}/state`)).json()) as {
      docs: Record<string, unknown>;
    };
    expect(st2.docs).toEqual({});
  });

  it('reports the AI endpoint as disabled without an API key', async () => {
    const { req } = setup();
    const key = await appKey('test-shared-secret');
    const res = await req(`/api/${key}/ai`, {
      method: 'POST',
      body: JSON.stringify({ prompt: 'x' }),
    });
    expect(res.status).toBe(501);
  });

  it('serves hashed, immutable app assets referenced by the shell, with a strict CSP', async () => {
    const { req } = setup();
    const key = await appKey('test-shared-secret');
    const res = await req(`/app/${key}`);
    const csp = res.headers.get('content-security-policy') ?? '';
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).toContain('tile.openstreetmap.org');
    expect(res.headers.get('permissions-policy')).toContain('geolocation=(self)');
    const html = await res.text();
    const js = /\/app\/assets\/(app-[0-9a-f]{10}\.js)/.exec(html)?.[1];
    const css = /\/app\/assets\/(app-[0-9a-f]{10}\.css)/.exec(html)?.[1];
    expect(js && css).toBeTruthy();
    expect(html).not.toMatch(/<script>(?!<\/script>)/);
    const a = await req(`/app/assets/${js}`);
    expect(a.status).toBe(200);
    expect(a.headers.get('content-type')).toContain('javascript');
    expect(a.headers.get('cache-control')).toContain('immutable');
    expect((await req(`/app/assets/${css}`)).headers.get('content-type')).toContain('text/css');
    expect((await req('/app/assets/leaflet-1.9.4.js')).status).toBe(200);
    expect((await req('/app/assets/nope.js')).status).toBe(404);
    expect(Object.keys(APP_ASSETS)).toHaveLength(4);
    expect(APP_HTML).toContain('__APP_KEY__');
    expect(APP_ASSETS['leaflet-1.9.4.js']).not.toContain('sourceMappingURL');
  });

  it('validates the heart-rate window and route ids', async () => {
    const { req } = setup();
    const key = await appKey('test-shared-secret');
    expect((await req(`/api/${key}/hr?from=x&to=y`)).status).toBe(400);
    const from = '2026-12-05T18:00:00Z';
    expect((await req(`/api/${key}/hr?from=${from}&to=2026-12-06T08:00:00Z`)).status).toBe(400);
    expect((await req(`/api/${key}/route/abc`)).status).toBe(400);
  });

  it('keeps heart-rate samples inside the window, from physical or civil time', () => {
    const from = Date.parse('2026-12-05T18:00:00Z');
    const to = Date.parse('2026-12-05T19:00:00Z');
    const pts = [
      { heartRate: { beatsPerMinute: 120, sampleTime: { physicalTime: '2026-12-05T18:10:00Z' } } },
      { heartRate: { beatsPerMinute: 90, sampleTime: { physicalTime: '2026-12-05T17:59:00Z' } } },
      {
        heartRate: {
          beatsPerMinute: '130',
          sampleTime: {
            civilTime: { date: { year: 2026, month: 12, day: 5 }, time: { hours: 19, minutes: 5 } },
          },
        },
      },
      { heartRate: { beatsPerMinute: 0, sampleTime: { physicalTime: '2026-12-05T18:20:00Z' } } },
    ];
    // 19:05 in Paris (UTC+1 in December) is 18:05 UTC.
    expect(sampleMs(pts[2]?.heartRate.sampleTime as Record<string, unknown>)).toBe(
      Date.parse('2026-12-05T18:05:00Z'),
    );
    expect(hrWindow(pts as Array<Record<string, unknown>>, from, to)).toEqual([
      [300, 130],
      [600, 120],
    ]);
  });

  it('turns heart-rate rollups into minutes of the day', () => {
    const start = Date.parse('2026-12-01T23:00:00Z');
    const pts = [
      {
        startTime: '2026-12-02T21:33:00Z',
        heartRate: { beatsPerMinuteAvg: 70.79, beatsPerMinuteMax: 79, beatsPerMinuteMin: 67 },
      },
      { startTime: '2026-12-01T23:01:00Z', heartRate: { beatsPerMinuteAvg: 58.2 } },
      { startTime: '2026-12-02T00:00:00Z', heartRate: {} },
    ];
    expect(hrMinutes(pts, start)).toEqual([
      [1, 58, 58, 58],
      [1353, 71, 67, 79],
    ]);
  });

  it('refuses a heart-rate day in the future or badly written', async () => {
    const { req } = setup();
    const key = await appKey('test-shared-secret');
    expect((await req(`/api/${key}/hrday?date=2099-01-01`)).status).toBe(400);
    expect((await req(`/api/${key}/hrday?date=hier`)).status).toBe(400);
  });
});
