// One compact, read-only snapshot of everything the owner's app needs, in a
// single tool call: sleep (with the latest night's stages), recovery inputs
// (resting HR, HRV, breathing, SpO2, skin temperature), steps, calories,
// workouts, device and connection status. Each source fails independently:
// a missing data type lands in `errors` and the rest still returns.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { Env } from '../../env';
import { toolErrorResult } from '../../lib/errors';
import { addDaysIso, dailyRollUpBody } from '../../providers/google/civil';
import { GoogleClient } from '../../providers/google/client';

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): number | undefined => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return undefined;
};
const pad = (n: number) => String(n).padStart(2, '0');

/** `{year,month,day}` → `YYYY-MM-DD`. */
export function civilDate(d: unknown): string | undefined {
  if (!isRec(d)) return undefined;
  const y = num(d.year);
  const m = num(d.month);
  const day = num(d.day);
  if (!y || !m || !day) return undefined;
  return `${y}-${pad(m)}-${pad(day)}`;
}

/** Parses Google durations like "3600s" or "42.200s" into seconds. */
export function durSec(v: unknown): number | undefined {
  if (typeof v !== 'string') return num(v);
  const m = /^(-?\d+(?:\.\d+)?)s$/.exec(v.trim());
  return m ? Number(m[1]) : undefined;
}

/** Local civil date of an instant, given Google's UTC offset string. */
export function localDate(iso: unknown, offset: unknown): string | undefined {
  if (typeof iso !== 'string') return undefined;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return undefined;
  const off = durSec(offset) ?? 0;
  return new Date(t + off * 1000).toISOString().slice(0, 10);
}

/** First numeric leaf of an object (depth-first), skipping civil time keys. */
export function firstNumber(o: unknown): number | undefined {
  if (!isRec(o)) return num(o);
  for (const [k, v] of Object.entries(o)) {
    if (/time|date/i.test(k)) continue;
    const n = num(v);
    if (n !== undefined) return n;
  }
  for (const [k, v] of Object.entries(o)) {
    if (/time|date/i.test(k)) continue;
    if (isRec(v)) {
      const n = firstNumber(v);
      if (n !== undefined) return n;
    }
  }
  return undefined;
}

const camel = (slug: string) => slug.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());

type Night = {
  date: string;
  start: string;
  end: string;
  offsetSec: number;
  asleep: number;
  awake: number;
  inBed: number;
  deep?: number;
  rem?: number;
  light?: number;
  wakeCount?: number;
  main: boolean;
};

export function compactSleep(points: Rec[]): {
  nights: Night[];
  last?: { start: string; end: string; offsetSec: number; stages: Array<[string, number, number]> };
} {
  const nights: Night[] = [];
  let last:
    | { start: string; end: string; offsetSec: number; stages: Array<[string, number, number]> }
    | undefined;
  for (const p of points) {
    const s = isRec(p.sleep) ? p.sleep : undefined;
    if (!s || !isRec(s.interval)) continue;
    const iv = s.interval;
    const start = String(iv.startTime ?? '');
    const end = String(iv.endTime ?? '');
    const offsetSec = durSec(iv.endUtcOffset) ?? 0;
    const sum = isRec(s.summary) ? s.summary : {};
    const stg: Record<string, { minutes?: number; count?: number }> = {};
    for (const x of Array.isArray(sum.stagesSummary) ? sum.stagesSummary : []) {
      if (isRec(x) && typeof x.type === 'string')
        stg[x.type] = { minutes: num(x.minutes), count: num(x.count) };
    }
    const meta = isRec(s.metadata) ? s.metadata : {};
    const night: Night = {
      date: localDate(end, iv.endUtcOffset) ?? end.slice(0, 10),
      start,
      end,
      offsetSec,
      asleep: num(sum.minutesAsleep) ?? 0,
      awake: num(sum.minutesAwake) ?? 0,
      inBed:
        num(sum.minutesInSleepPeriod) ?? Math.round((Date.parse(end) - Date.parse(start)) / 60000),
      deep: stg.DEEP?.minutes,
      rem: stg.REM?.minutes,
      light: stg.LIGHT?.minutes,
      wakeCount: stg.AWAKE?.count,
      main: meta.mainSleep !== false,
    };
    nights.push(night);
    if (!last && night.main && Array.isArray(s.stages)) {
      const t0 = Date.parse(start);
      const stages: Array<[string, number, number]> = [];
      for (const st of s.stages) {
        if (!isRec(st)) continue;
        const a = Date.parse(String(st.startTime));
        const b = Date.parse(String(st.endTime));
        if (Number.isNaN(a) || Number.isNaN(b)) continue;
        stages.push([String(st.type), Math.round((a - t0) / 60000), Math.round((b - a) / 60000)]);
      }
      last = { start, end, offsetSec, stages };
    }
  }
  return { nights, last };
}

export function compactDaily(points: Rec[], key: string, field: string): Array<[string, number]> {
  const out: Array<[string, number]> = [];
  for (const p of points) {
    const r = p[key];
    if (!isRec(r)) continue;
    const d = civilDate(r.date);
    const v = num(r[field]);
    if (d && v !== undefined) out.push([d, v]);
  }
  return out.sort((a, b) => a[0].localeCompare(b[0]));
}

export function compactRollup(points: Rec[], slug: string): Array<[string, number]> {
  const out: Array<[string, number]> = [];
  for (const p of points) {
    const st = isRec(p.civilStartTime) ? p.civilStartTime : undefined;
    const d = st ? civilDate(st.date) : undefined;
    const v = firstNumber(p[camel(slug)]);
    if (d && v !== undefined) out.push([d, v]);
  }
  return out.sort((a, b) => a[0].localeCompare(b[0]));
}

/** Active zone minutes per day: [date, total, fat burn, cardio, peak] (cardio/peak count double). */
export function compactAzm(points: Rec[]): Array<[string, number, number, number, number]> {
  const out: Array<[string, number, number, number, number]> = [];
  for (const p of points) {
    const st = isRec(p.civilStartTime) ? p.civilStartTime : undefined;
    const d = st ? civilDate(st.date) : undefined;
    const z = isRec(p.activeZoneMinutes) ? p.activeZoneMinutes : undefined;
    if (!d || !z) continue;
    const fat = num(z.sumInFatBurnHeartZone) ?? 0;
    const cardio = num(z.sumInCardioHeartZone) ?? 0;
    const peak = num(z.sumInPeakHeartZone) ?? 0;
    out.push([d, fat + 2 * cardio + 2 * peak, fat, cardio, peak]);
  }
  return out.sort((a, b) => a[0].localeCompare(b[0]));
}

/** Keeps the last value seen for each date (rollup windows can overlap). */
export function dedupe(rows: Array<[string, number]>): Array<[string, number]> {
  return [...new Map(rows)].sort((a, b) => a[0].localeCompare(b[0]));
}

export function compactWorkouts(points: Rec[]) {
  const out = [];
  for (const p of points) {
    const e = isRec(p.exercise) ? p.exercise : undefined;
    if (!e || !isRec(e.interval)) continue;
    const m = isRec(e.metricsSummary) ? e.metricsSummary : {};
    const z = isRec(m.heartRateZoneDurations) ? m.heartRateZoneDurations : {};
    const name = typeof p.name === 'string' ? p.name : '';
    const dist = num(m.distanceMillimeters);
    out.push({
      id: name.split('/').pop() ?? '',
      type: typeof e.exerciseType === 'string' ? e.exerciseType : '',
      name: typeof e.displayName === 'string' ? e.displayName : '',
      start: String(e.interval.startTime ?? ''),
      date: localDate(e.interval.startTime, e.interval.startUtcOffset),
      minutes: Math.round((durSec(e.activeDuration) ?? 0) / 60),
      avgHr: num(m.averageHeartRateBeatsPerMinute),
      kcal: num(m.caloriesKcal),
      steps: num(m.steps),
      km: dist !== undefined ? Math.round(dist / 10000) / 100 : undefined,
      azm: num(m.activeZoneMinutes),
      zones: {
        light: Math.round((durSec(z.lightTime) ?? 0) / 60),
        moderate: Math.round((durSec(z.moderateTime) ?? 0) / 60),
        vigorous: Math.round((durSec(z.vigorousTime) ?? 0) / 60),
        peak: Math.round((durSec(z.peakTime) ?? 0) / 60),
      },
      measured: isRec(p.dataSource) ? p.dataSource.recordingMethod : undefined,
    });
  }
  return out;
}

const DataPoints = z
  .object({ dataPoints: z.array(z.record(z.string(), z.unknown())).optional() })
  .passthrough();
const Rollup = z
  .object({ rollupDataPoints: z.array(z.record(z.string(), z.unknown())).optional() })
  .passthrough();

export type Dashboard = Record<string, unknown> & { errors: Record<string, string> };

/** Builds the compact snapshot used by the app and by the app_dashboard tool. */
export async function buildDashboard(
  env: Env,
  client: GoogleClient,
  days: number,
  end: string,
): Promise<Dashboard> {
  const n = days;
  const errors: Record<string, string> = {};
  const safe = async <T>(key: string, fn: () => Promise<T>): Promise<T | undefined> => {
    try {
      return await fn();
    } catch (err) {
      errors[key] = err instanceof Error ? err.message.slice(0, 160) : String(err);
      return undefined;
    }
  };
  const reconcile = (slug: string, pageSize: number) =>
    client
      .requestJson(DataPoints, {
        path: `/v4/users/me/dataTypes/${slug}/dataPoints:reconcile`,
        query: { pageSize },
      })
      .then((r) => (r.dataPoints ?? []) as Rec[]);
  const rollupRange = (slug: string, from: string, toExclusive: string) =>
    client
      .requestJson(Rollup, {
        path: `/v4/users/me/dataTypes/${slug}/dataPoints:dailyRollUp`,
        method: 'POST',
        json: dailyRollUpBody(from, toExclusive),
      })
      .then((r) => (r.rollupDataPoints ?? []) as Rec[]);
  const rollup = (slug: string, span: number) =>
    rollupRange(slug, addDaysIso(end, -(span - 1)), addDaysIso(end, 1));

  const [sleep, rhr, hrv, resp, spo2, temp, steps, kcal, workouts, devices, kv, extra] =
    await Promise.all([
      safe('sleep', () => reconcile('sleep', Math.min(60, n))),
      safe('rhr', () => reconcile('daily-resting-heart-rate', n)),
      safe('hrv', () => reconcile('daily-heart-rate-variability', n)),
      safe('resp', () => reconcile('daily-respiratory-rate', n)),
      safe('spo2', () => reconcile('daily-oxygen-saturation', n)),
      safe('temp', () => reconcile('daily-sleep-temperature-derivations', n)),
      safe('steps', () => rollup('steps', Math.min(30, n))),
      safe('calories', async () => {
        // Google caps total-calories rollups at 14 days per call.
        const older = await rollupRange(
          'total-calories',
          addDaysIso(end, -27),
          addDaysIso(end, -13),
        );
        const recent = await rollup('total-calories', 14);
        return [...older, ...recent];
      }),
      safe('workouts', () =>
        client
          .requestJson(DataPoints, {
            path: '/v4/users/me/dataTypes/exercise/dataPoints',
            query: { pageSize: 15 },
          })
          .then((r) => (r.dataPoints ?? []) as Rec[]),
      ),
      safe('device', () =>
        client
          .requestJson(
            z
              .object({
                pairedDevices: z.array(z.record(z.string(), z.unknown())).optional(),
              })
              .passthrough(),
            {
              path: '/v4/users/me/pairedDevices',
            },
          )
          .then((r) => (r.pairedDevices ?? []) as Rec[]),
      ),
      Promise.all([
        env.TOKENS.get('connected_at'),
        env.TOKENS.get('refresh_token'),
        env.TOKENS.get('auth_error'),
      ]),
      Promise.all([
        safe('distance', () => rollup('distance', Math.min(30, n))),
        safe('azm', () => rollup('active-zone-minutes', Math.min(30, n))),
        safe('activeKcal', () => rollup('active-energy-burned', 14)),
      ]),
    ]);
  const [distance, azm, activeKcal] = extra;

  const [connectedAt, refresh, authError] = kv;
  const age = connectedAt ? (Date.now() / 1000 - Number(connectedAt)) / 86400 : null;
  const dev = devices?.[0];
  const temps: Array<[string, number]> = [];
  for (const p of temp ?? []) {
    const r = p.dailySleepTemperatureDerivations;
    if (!isRec(r)) continue;
    const d = civilDate(r.date);
    const a = num(r.nightlyTemperatureCelsius);
    const b = num(r.baselineTemperatureCelsius);
    if (d && a !== undefined && b !== undefined) temps.push([d, Math.round((a - b) * 100) / 100]);
  }
  temps.sort((a, b) => a[0].localeCompare(b[0]));

  return {
    generatedAt: new Date().toISOString(),
    today: end,
    connection: {
      connected: Boolean(refresh) && !authError,
      daysLeftIfTesting: age === null ? null : Math.max(0, Math.round((7 - age) * 10) / 10),
      authError: authError ?? null,
    },
    device: dev
      ? {
          name: dev.deviceVersion ?? null,
          battery: num(dev.batteryLevel) ?? null,
          lastSync: dev.lastSyncTime ?? null,
        }
      : null,
    sleep: sleep ? compactSleep(sleep) : { nights: [] },
    rhr: compactDaily(rhr ?? [], 'dailyRestingHeartRate', 'beatsPerMinute'),
    hrv: compactDaily(
      hrv ?? [],
      'dailyHeartRateVariability',
      'averageHeartRateVariabilityMilliseconds',
    ),
    resp: compactDaily(resp ?? [], 'dailyRespiratoryRate', 'breathsPerMinute'),
    spo2: compactDaily(spo2 ?? [], 'dailyOxygenSaturation', 'averagePercentage'),
    tempDelta: temps,
    steps: compactRollup(steps ?? [], 'steps'),
    calories: dedupe(compactRollup(kcal ?? [], 'total-calories')),
    activeKcal: compactRollup(activeKcal ?? [], 'active-energy-burned'),
    distanceKm: compactRollup(distance ?? [], 'distance').map(
      ([d, mm]) => [d, Math.round(mm / 10_000) / 100] as [string, number],
    ),
    azm: compactAzm(azm ?? []),
    hrvDeep: compactDaily(
      hrv ?? [],
      'dailyHeartRateVariability',
      'deepSleepRootMeanSquareOfSuccessiveDifferencesMilliseconds',
    ),
    nremHr: compactDaily(hrv ?? [], 'dailyHeartRateVariability', 'nonRemHeartRateBeatsPerMinute'),
    workouts: compactWorkouts(workouts ?? []),
    errors,
  };
}

export const parisToday = (): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());

export function registerDashboardTool(server: McpServer, env: Env): void {
  const client = new GoogleClient(env);

  server.registerTool(
    'app_dashboard',
    {
      title: 'Compact health dashboard (one call)',
      description:
        "Everything the owner's app needs in one compact JSON: connection + device status, sleep nights (asleep/awake/deep/REM/light minutes, wake count) and the latest night's stages, daily resting HR, HRV (ms), breathing rate, SpO2 (%), skin temperature deviation (°C vs baseline), steps, total calories, recent workouts. Dates are local civil dates (YYYY-MM-DD). Read-only.",
      inputSchema: {
        days: z.number().int().min(7).max(120).optional().describe('history depth, default 35'),
        today: z
          .string()
          .optional()
          .describe(
            'YYYY-MM-DD local date used as the end of rollups; default today in Europe/Paris',
          ),
      },
    },
    async ({ days, today }) => {
      try {
        const end = today && /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : parisToday();
        const out = await buildDashboard(env, client, days ?? 35, end);
        return { content: [{ type: 'text' as const, text: JSON.stringify(out) }] };
      } catch (err) {
        return toolErrorResult(err);
      }
    },
  );
}
