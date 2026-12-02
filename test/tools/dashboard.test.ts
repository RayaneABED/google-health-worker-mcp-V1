import { describe, expect, it } from 'vitest';
import {
  civilDate,
  compactAzm,
  compactDaily,
  compactRollup,
  compactSleep,
  compactWorkouts,
  dedupe,
  durSec,
  localDate,
} from '../../src/tools/read/dashboard';

describe('dashboard helpers', () => {
  it('parses dates and durations', () => {
    expect(civilDate({ year: 2026, month: 11, day: 3 })).toBe('2026-11-03');
    expect(durSec('42.200s')).toBe(42.2);
    expect(durSec('3600s')).toBe(3600);
    expect(localDate('2026-11-11T23:30:00Z', '3600s')).toBe('2026-11-12');
  });

  it('compacts sleep with the latest main night stages', () => {
    const { nights, last } = compactSleep([
      {
        sleep: {
          interval: {
            startTime: '2026-11-10T23:35:00Z',
            endTime: '2026-11-11T10:13:00Z',
            endUtcOffset: '3600s',
          },
          stages: [
            { startTime: '2026-11-10T23:35:00Z', endTime: '2026-11-10T23:40:00Z', type: 'AWAKE' },
            { startTime: '2026-11-10T23:40:00Z', endTime: '2026-11-10T23:52:00Z', type: 'LIGHT' },
          ],
          metadata: { mainSleep: true },
          summary: {
            minutesInSleepPeriod: '638',
            minutesAsleep: '590',
            minutesAwake: '48',
            stagesSummary: [
              { type: 'AWAKE', minutes: '48', count: '7' },
              { type: 'DEEP', minutes: '89', count: '6' },
              { type: 'REM', minutes: '111', count: '12' },
              { type: 'LIGHT', minutes: '390', count: '20' },
            ],
          },
        },
      },
    ]);
    expect(nights[0]).toMatchObject({
      date: '2026-11-11',
      asleep: 590,
      awake: 48,
      inBed: 638,
      deep: 89,
      rem: 111,
      light: 390,
      wakeCount: 7,
      main: true,
    });
    expect(last?.stages).toEqual([
      ['AWAKE', 0, 5],
      ['LIGHT', 5, 12],
    ]);
  });

  it('compacts daily series sorted by date', () => {
    const s = compactDaily(
      [
        {
          dailyHeartRateVariability: {
            date: { year: 2026, month: 11, day: 13 },
            averageHeartRateVariabilityMilliseconds: 56.6,
          },
        },
        {
          dailyHeartRateVariability: {
            date: { year: 2026, month: 11, day: 11 },
            averageHeartRateVariabilityMilliseconds: 53.95,
          },
        },
      ],
      'dailyHeartRateVariability',
      'averageHeartRateVariabilityMilliseconds',
    );
    expect(s).toEqual([
      ['2026-11-11', 53.95],
      ['2026-11-13', 56.6],
    ]);
  });

  it('compacts rollups by data type key', () => {
    const r = compactRollup(
      [
        {
          civilStartTime: { date: { year: 2026, month: 11, day: 10 }, time: {} },
          steps: { countSum: '8160' },
        },
      ],
      'steps',
    );
    expect(r).toEqual([['2026-11-10', 8160]]);
    const c = compactRollup(
      [
        {
          civilStartTime: { date: { year: 2026, month: 11, day: 10 } },
          totalCalories: { kcalSum: 2900.5 },
        },
      ],
      'total-calories',
    );
    expect(c).toEqual([['2026-11-10', 2900.5]]);
  });

  it('compacts workouts', () => {
    const w = compactWorkouts([
      {
        name: 'users/1/dataTypes/exercise/dataPoints/304',
        dataSource: { recordingMethod: 'PASSIVELY_MEASURED' },
        exercise: {
          interval: { startTime: '2026-11-09T10:15:28.800Z', startUtcOffset: '3600s' },
          exerciseType: 'WALKING',
          displayName: 'Marche',
          activeDuration: '1260s',
          metricsSummary: {
            caloriesKcal: 96,
            steps: '2100',
            averageHeartRateBeatsPerMinute: '110',
            activeZoneMinutes: '12',
            distanceMillimeters: '1650000',
            heartRateZoneDurations: { moderateTime: '600s' },
          },
        },
      },
    ]);
    expect(w[0]).toMatchObject({
      id: '304',
      name: 'Marche',
      minutes: 21,
      avgHr: 110,
      kcal: 96,
      steps: 2100,
      km: 1.65,
      azm: 12,
      date: '2026-11-09',
    });
    expect(w[0]?.zones.moderate).toBe(10);
  });

  it('compacts active zone minutes with cardio and peak counting double', () => {
    const pts = [
      {
        civilStartTime: { date: { year: 2026, month: 12, day: 3 } },
        activeZoneMinutes: {
          sumInFatBurnHeartZone: '20',
          sumInCardioHeartZone: 5,
          sumInPeakHeartZone: 1,
        },
      },
      { civilStartTime: { date: { year: 2026, month: 12, day: 2 } }, activeZoneMinutes: {} },
      { civilStartTime: { date: { year: 2026, month: 12, day: 4 } } },
    ];
    expect(compactAzm(pts)).toEqual([
      ['2026-12-02', 0, 0, 0, 0],
      ['2026-12-03', 32, 20, 5, 1],
    ]);
  });

  it('keeps one value per date when rollup windows overlap', () => {
    expect(
      dedupe([
        ['2026-12-03', 2500],
        ['2026-12-01', 2400],
        ['2026-12-03', 2600],
      ]),
    ).toEqual([
      ['2026-12-01', 2400],
      ['2026-12-03', 2600],
    ]);
  });
});
