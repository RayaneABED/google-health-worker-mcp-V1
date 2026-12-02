// Generic, read-only access to the whole Google Health API v4 surface.
//
// The typed tools elsewhere cover the common metrics; these tools let Claude
// reach *every* data type (47+ and growing), page through history, run
// rollups and export exercise routes (GPS) without new code per type.
// Responses are Google's raw JSON, size-capped for the model's context.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { Env } from '../../env';
import { toolErrorResult } from '../../lib/errors';
import { addDaysIso, dailyRollUpBody } from '../../providers/google/civil';
import { GoogleClient } from '../../providers/google/client';

const MAX_TEXT_CHARS = 90_000;

const DATA_TYPE = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'kebab-case dataType, e.g. heart-rate')
  .describe('Google Health dataType slug (kebab-case), e.g. steps, heart-rate, sleep, exercise');

// Best-known catalog (Google keeps adding types; an unknown slug simply 404s).
// https://developers.google.com/health/data-types
export const KNOWN_DATA_TYPES: Array<{ dataType: string; scope: string; note?: string }> = [
  { dataType: 'steps', scope: 'activity_and_fitness' },
  { dataType: 'distance', scope: 'activity_and_fitness' },
  { dataType: 'floors', scope: 'activity_and_fitness' },
  { dataType: 'altitude', scope: 'activity_and_fitness' },
  { dataType: 'total-calories', scope: 'activity_and_fitness', note: 'rollup max 14 days' },
  { dataType: 'active-energy-burned', scope: 'activity_and_fitness' },
  { dataType: 'active-minutes', scope: 'activity_and_fitness', note: 'rollup max 14 days' },
  { dataType: 'active-zone-minutes', scope: 'activity_and_fitness' },
  { dataType: 'activity-level', scope: 'activity_and_fitness' },
  { dataType: 'sedentary-period', scope: 'activity_and_fitness' },
  { dataType: 'calories-in-heart-rate-zone', scope: 'activity_and_fitness', note: 'rollup only' },
  { dataType: 'time-in-heart-rate-zone', scope: 'activity_and_fitness' },
  {
    dataType: 'exercise',
    scope: 'activity_and_fitness',
    note: 'sessions; GPS via gh_export_exercise_tcx',
  },
  { dataType: 'swim-lengths-data', scope: 'activity_and_fitness' },
  { dataType: 'vo2-max', scope: 'activity_and_fitness' },
  { dataType: 'run-vo2-max', scope: 'activity_and_fitness' },
  { dataType: 'daily-vo2-max', scope: 'activity_and_fitness' },
  {
    dataType: 'heart-rate',
    scope: 'health_metrics_and_measurements',
    note: '1-second samples; rollup max 14 days',
  },
  { dataType: 'heart-rate-variability', scope: 'health_metrics_and_measurements' },
  { dataType: 'daily-heart-rate-variability', scope: 'health_metrics_and_measurements' },
  { dataType: 'daily-resting-heart-rate', scope: 'health_metrics_and_measurements' },
  { dataType: 'daily-heart-rate-zones', scope: 'health_metrics_and_measurements' },
  { dataType: 'oxygen-saturation', scope: 'health_metrics_and_measurements' },
  { dataType: 'daily-oxygen-saturation', scope: 'health_metrics_and_measurements' },
  { dataType: 'respiratory-rate-sleep-summary', scope: 'health_metrics_and_measurements' },
  { dataType: 'daily-respiratory-rate', scope: 'health_metrics_and_measurements' },
  { dataType: 'daily-sleep-temperature-derivations', scope: 'health_metrics_and_measurements' },
  { dataType: 'core-body-temperature', scope: 'health_metrics_and_measurements' },
  { dataType: 'weight', scope: 'health_metrics_and_measurements' },
  { dataType: 'body-fat', scope: 'health_metrics_and_measurements' },
  { dataType: 'blood-glucose', scope: 'health_metrics_and_measurements' },
  { dataType: 'sleep', scope: 'sleep', note: 'sessions with stages' },
  { dataType: 'nutrition-log', scope: 'nutrition' },
  { dataType: 'hydration-log', scope: 'nutrition' },
  { dataType: 'food', scope: 'nutrition' },
  { dataType: 'food-measurement-unit', scope: 'nutrition' },
  { dataType: 'electrocardiogram', scope: 'ecg' },
  { dataType: 'irregular-rhythm-notification', scope: 'irn' },
];

function capText(text: string): string {
  if (text.length <= MAX_TEXT_CHARS) return text;
  return `${text.slice(0, MAX_TEXT_CHARS)}\n…[truncated ${text.length - MAX_TEXT_CHARS} chars — use a smaller pageSize, a filter, or the nextPageToken]`;
}

function ok(text: string) {
  return { content: [{ type: 'text' as const, text: capText(text) }] };
}

function pretty(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw), null, 1);
  } catch {
    return raw;
  }
}

/** Accepts `users/me/dataTypes/exercise/dataPoints/123` or a bare id. */
function dataPointName(dataType: string, idOrName: string): string {
  if (idOrName.startsWith('users/')) return idOrName;
  return `users/me/dataTypes/${dataType}/dataPoints/${idOrName}`;
}

type TrackPoint = {
  t?: string;
  lat?: number;
  lon?: number;
  alt?: number;
  dist?: number;
  hr?: number;
};

/** Minimal TCX parser: pulls Trackpoints and the lap summaries out of the XML. */
export function parseTcx(xml: string): {
  points: TrackPoint[];
  laps: Array<Record<string, number>>;
} {
  const tag = (block: string, name: string) => {
    const m = new RegExp(`<(?:\\w+:)?${name}>([^<]*)</(?:\\w+:)?${name}>`).exec(block);
    return m?.[1];
  };
  const numTag = (block: string, name: string) => {
    const v = tag(block, name);
    return v !== undefined && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined;
  };
  const points: TrackPoint[] = [];
  for (const m of xml.matchAll(/<(?:\w+:)?Trackpoint>([\s\S]*?)<\/(?:\w+:)?Trackpoint>/g)) {
    const b = m[1] ?? '';
    const hrBlock = /<(?:\w+:)?HeartRateBpm>([\s\S]*?)<\/(?:\w+:)?HeartRateBpm>/.exec(b)?.[1];
    points.push({
      t: tag(b, 'Time'),
      lat: numTag(b, 'LatitudeDegrees'),
      lon: numTag(b, 'LongitudeDegrees'),
      alt: numTag(b, 'AltitudeMeters'),
      dist: numTag(b, 'DistanceMeters'),
      hr: hrBlock ? numTag(hrBlock, 'Value') : undefined,
    });
  }
  const laps: Array<Record<string, number>> = [];
  for (const m of xml.matchAll(/<(?:\w+:)?Lap\b[^>]*>([\s\S]*?)<\/(?:\w+:)?Lap>/g)) {
    const head = (m[1] ?? '').split(/<(?:\w+:)?Track>/)[0] ?? '';
    const lap: Record<string, number> = {};
    for (const k of ['TotalTimeSeconds', 'DistanceMeters', 'Calories', 'MaximumSpeed']) {
      const v = numTag(head, k);
      if (v !== undefined) lap[k] = v;
    }
    laps.push(lap);
  }
  return { points, laps };
}

/** Evenly downsample, always keeping the first and last point. */
export function downsample<T>(arr: T[], max: number): T[] {
  if (arr.length <= max || max < 2) return arr;
  const out: T[] = [];
  const step = (arr.length - 1) / (max - 1);
  for (let i = 0; i < max; i++) {
    const v = arr[Math.round(i * step)];
    if (v !== undefined) out.push(v);
  }
  return out;
}

export function registerRawReadTools(server: McpServer, env: Env): void {
  const client = new GoogleClient(env);

  server.registerTool(
    'gh_list_data_types',
    {
      title: 'Catalog of Google Health data types',
      description:
        'Best-known Google Health dataType slugs with their OAuth scope. Use these slugs with the other gh_* tools. Not exhaustive: Google keeps adding types; an unknown slug returns 404.',
      inputSchema: {},
    },
    async () => ok(JSON.stringify(KNOWN_DATA_TYPES, null, 1)),
  );

  server.registerTool(
    'gh_list_data_points',
    {
      title: 'Raw data points for any data type',
      description:
        'GET /v4/users/me/dataTypes/{dataType}/dataPoints — raw points (newest first) for ANY data type, with paging. Optional `filter` uses snake_case field paths, e.g. `heart_rate.sample_time.physical_time >= "2026-12-01T00:00:00Z"` or `sleep.interval.civil_start_time >= "2026-12-01"` or `exercise.interval.civil_start_time >= "2026-12-01"`. If a filter returns 400, retry without it and narrow by date client-side. Returns Google\'s raw JSON including nextPageToken.',
      inputSchema: {
        dataType: DATA_TYPE,
        filter: z.string().optional(),
        pageSize: z.number().int().min(1).max(10000).optional().describe('default 100'),
        pageToken: z.string().optional(),
      },
    },
    async ({ dataType, filter, pageSize, pageToken }) => {
      try {
        const raw = await client.requestText({
          path: `/v4/users/me/dataTypes/${dataType}/dataPoints`,
          query: { pageSize: pageSize ?? 100, pageToken, filter },
        });
        return ok(pretty(raw));
      } catch (err) {
        return toolErrorResult(err);
      }
    },
  );

  server.registerTool(
    'gh_reconcile_data_points',
    {
      title: 'Reconciled (deduplicated, cross-source) data points',
      description:
        'GET /v4/users/me/dataTypes/{dataType}/dataPoints:reconcile — one clean stream across sources, the same values the Fitbit / Google Health app shows. Same filter/paging rules as gh_list_data_points.',
      inputSchema: {
        dataType: DATA_TYPE,
        filter: z.string().optional(),
        pageSize: z.number().int().min(1).max(10000).optional().describe('default 100'),
        pageToken: z.string().optional(),
      },
    },
    async ({ dataType, filter, pageSize, pageToken }) => {
      try {
        const raw = await client.requestText({
          path: `/v4/users/me/dataTypes/${dataType}/dataPoints:reconcile`,
          query: { pageSize: pageSize ?? 100, pageToken, filter },
        });
        return ok(pretty(raw));
      } catch (err) {
        return toolErrorResult(err);
      }
    },
  );

  server.registerTool(
    'gh_get_data_point',
    {
      title: 'One data point (e.g. a full exercise session)',
      description:
        'GET a single data point by id or full resource name (users/me/dataTypes/{dataType}/dataPoints/{id}). Use it to open one workout or one sleep session with all its fields (metricsSummary, laps, splits, events, stages).',
      inputSchema: {
        dataType: DATA_TYPE,
        idOrName: z.string().min(1),
      },
    },
    async ({ dataType, idOrName }) => {
      try {
        const raw = await client.requestText({ path: `/v4/${dataPointName(dataType, idOrName)}` });
        return ok(pretty(raw));
      } catch (err) {
        return toolErrorResult(err);
      }
    },
  );

  server.registerTool(
    'gh_daily_rollup',
    {
      title: 'Daily aggregates for any data type',
      description:
        'POST /v4/users/me/dataTypes/{dataType}/dataPoints:dailyRollUp over civil days [start, end] inclusive. Works for steps, distance, floors, total-calories, active-minutes, active-zone-minutes, heart-rate, calories-in-heart-rate-zone… Google caps some types (heart-rate, total-calories, active-minutes, calories-in-heart-rate-zone) at 14 days per call.',
      inputSchema: {
        dataType: DATA_TYPE,
        start: z.string().describe('YYYY-MM-DD'),
        end: z.string().describe('YYYY-MM-DD, inclusive'),
        windowSizeDays: z.number().int().min(1).max(31).optional().describe('default 1'),
      },
    },
    async ({ dataType, start, end, windowSizeDays }) => {
      try {
        const body = {
          ...dailyRollUpBody(start, addDaysIso(end, 1)),
          windowSizeDays: windowSizeDays ?? 1,
        };
        const raw = await client.requestText({
          path: `/v4/users/me/dataTypes/${dataType}/dataPoints:dailyRollUp`,
          method: 'POST',
          json: body,
        });
        return ok(pretty(raw));
      } catch (err) {
        return toolErrorResult(err);
      }
    },
  );

  server.registerTool(
    'gh_rollup',
    {
      title: 'Physical-time aggregates (e.g. hourly heart rate)',
      description:
        'POST /v4/users/me/dataTypes/{dataType}/dataPoints:rollUp over an exact time window split into windowSize buckets (e.g. "3600s" for hourly, "300s" for 5-min). Use for a workout window or an hour-by-hour day. If Google rejects the body shape, pass `rawBody` with the exact JSON it expects.',
      inputSchema: {
        dataType: DATA_TYPE,
        startTime: z.string().optional().describe('RFC3339, e.g. 2026-12-02T07:00:00Z'),
        endTime: z.string().optional().describe('RFC3339'),
        windowSize: z.string().optional().describe('duration like "3600s"; default "3600s"'),
        rawBody: z.record(z.string(), z.unknown()).optional(),
      },
    },
    async ({ dataType, startTime, endTime, windowSize, rawBody }) => {
      try {
        if (!rawBody && (!startTime || !endTime)) {
          throw new Error('startTime and endTime are required unless rawBody is given');
        }
        const body = rawBody ?? {
          range: { startTime, endTime },
          windowSize: windowSize ?? '3600s',
        };
        const raw = await client.requestText({
          path: `/v4/users/me/dataTypes/${dataType}/dataPoints:rollUp`,
          method: 'POST',
          json: body,
        });
        return ok(pretty(raw));
      } catch (err) {
        return toolErrorResult(err);
      }
    },
  );

  server.registerTool(
    'gh_export_exercise_route',
    {
      title: 'GPS route + heart rate of one workout (TCX)',
      description:
        'Exports one exercise session as TCX (dataPoints.exportExerciseTcx) and returns its GPS track (lat/lon/altitude/distance/heart rate per point, downsampled) plus lap summaries. Requires the location.readonly scope and a workout started with GPS on the phone. Get the exercise id from gh_list_data_points (dataType "exercise").',
      inputSchema: {
        idOrName: z.string().min(1).describe('exercise data point id or full resource name'),
        maxPoints: z.number().int().min(2).max(5000).optional().describe('default 600'),
        includeRawTcx: z.boolean().optional().describe('also return the raw XML (large)'),
      },
    },
    async ({ idOrName, maxPoints, includeRawTcx }) => {
      try {
        const name = dataPointName('exercise', idOrName);
        const xml = await client.requestText({ path: `/v4/${name}:exportExerciseTcx` });
        const { points, laps } = parseTcx(xml);
        const gps = points.filter((p) => p.lat !== undefined && p.lon !== undefined);
        const result = {
          name,
          totalTrackpoints: points.length,
          gpsTrackpoints: gps.length,
          laps,
          track: downsample(points, maxPoints ?? 600),
          ...(includeRawTcx ? { rawTcx: xml } : {}),
        };
        return ok(JSON.stringify(result));
      } catch (err) {
        return toolErrorResult(err);
      }
    },
  );

  server.registerTool(
    'gh_api_get',
    {
      title: 'Any read-only Google Health GET',
      description:
        'Escape hatch: GET any Google Health API v4 path under /v4/users/me/ (e.g. /v4/users/me/identity, /v4/users/me/settings, /v4/users/me/pairedDevices, /v4/users/me/irnProfile). Read-only.',
      inputSchema: {
        path: z.string().regex(/^\/v4\/users\/me(\/|$)/, 'must start with /v4/users/me'),
        query: z.record(z.string(), z.string()).optional(),
      },
    },
    async ({ path, query }) => {
      try {
        if (path.includes('..')) throw new Error('invalid path');
        const raw = await client.requestText({ path, query });
        return ok(pretty(raw));
      } catch (err) {
        return toolErrorResult(err);
      }
    },
  );

  server.registerTool(
    'gh_connection_status',
    {
      title: 'Google connection status',
      description:
        'Whether the Google Health connection is alive, when it was made, how many days remain before the 7-day Testing-mode expiry, and which scopes were granted. Check this first if other tools fail with an auth error.',
      inputSchema: {},
    },
    async () => {
      try {
        const [connectedAt, refresh, scopes, authError] = await Promise.all([
          env.TOKENS.get('connected_at'),
          env.TOKENS.get('refresh_token'),
          env.TOKENS.get('granted_scopes'),
          env.TOKENS.get('auth_error'),
        ]);
        const now = Date.now() / 1000;
        const age = connectedAt ? (now - Number(connectedAt)) / 86400 : null;
        return ok(
          JSON.stringify({
            connected: Boolean(refresh) && !authError,
            connectedAt: connectedAt ? new Date(Number(connectedAt) * 1000).toISOString() : null,
            daysLeftIfTesting: age === null ? null : Math.max(0, 7 - age),
            authError,
            grantedScopes: (scopes ?? '').split(' ').filter(Boolean),
          }),
        );
      } catch (err) {
        return toolErrorResult(err);
      }
    },
  );
}
