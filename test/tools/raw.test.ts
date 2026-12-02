import { describe, expect, it } from 'vitest';
import { verifyAccess } from '../../src/auth/guard';
import { READ_SCOPES } from '../../src/lib/scopes';
import { downsample, KNOWN_DATA_TYPES, parseTcx } from '../../src/tools/read/raw';

const TCX = `<?xml version="1.0"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
 <Activities><Activity Sport="Running"><Id>2026-12-02T07:00:00Z</Id>
  <Lap StartTime="2026-12-02T07:00:00Z">
   <TotalTimeSeconds>600</TotalTimeSeconds><DistanceMeters>1500.5</DistanceMeters><Calories>120</Calories>
   <Track>
    <Trackpoint><Time>2026-12-02T07:00:00Z</Time>
     <Position><LatitudeDegrees>48.9472</LatitudeDegrees><LongitudeDegrees>2.2467</LongitudeDegrees></Position>
     <AltitudeMeters>31.2</AltitudeMeters><DistanceMeters>0</DistanceMeters>
     <HeartRateBpm><Value>98</Value></HeartRateBpm></Trackpoint>
    <Trackpoint><Time>2026-12-02T07:00:05Z</Time>
     <Position><LatitudeDegrees>48.9473</LatitudeDegrees><LongitudeDegrees>2.2469</LongitudeDegrees></Position>
     <DistanceMeters>14.2</DistanceMeters><HeartRateBpm><Value>104</Value></HeartRateBpm></Trackpoint>
    <Trackpoint><Time>2026-12-02T07:00:10Z</Time><HeartRateBpm><Value>110</Value></HeartRateBpm></Trackpoint>
   </Track>
  </Lap>
 </Activity></Activities>
</TrainingCenterDatabase>`;

describe('parseTcx', () => {
  it('extracts trackpoints with GPS, altitude, distance and heart rate', () => {
    const { points, laps } = parseTcx(TCX);
    expect(points).toHaveLength(3);
    expect(points[0]).toEqual({
      t: '2026-12-02T07:00:00Z',
      lat: 48.9472,
      lon: 2.2467,
      alt: 31.2,
      dist: 0,
      hr: 98,
    });
    expect(points[2]?.lat).toBeUndefined();
    expect(points[2]?.hr).toBe(110);
    expect(laps).toEqual([{ TotalTimeSeconds: 600, DistanceMeters: 1500.5, Calories: 120 }]);
  });

  it('handles namespaced tags', () => {
    const xml =
      '<ns:Trackpoint><ns:Time>t</ns:Time><ns:HeartRateBpm><ns:Value>77</ns:Value></ns:HeartRateBpm></ns:Trackpoint>';
    expect(parseTcx(xml).points[0]).toMatchObject({ t: 't', hr: 77 });
  });
});

describe('downsample', () => {
  it('keeps first and last and caps the length', () => {
    const arr = Array.from({ length: 1000 }, (_, i) => i);
    const out = downsample(arr, 10);
    expect(out).toHaveLength(10);
    expect(out[0]).toBe(0);
    expect(out[9]).toBe(999);
  });
  it('returns short arrays unchanged', () => {
    expect(downsample([1, 2, 3], 10)).toEqual([1, 2, 3]);
  });
});

describe('scopes and catalog', () => {
  it('requests read-only scopes only, including location', () => {
    expect(READ_SCOPES.every((s) => s.endsWith('.readonly'))).toBe(true);
    expect(READ_SCOPES).toContain('https://www.googleapis.com/auth/googlehealth.location.readonly');
  });
  it('catalog slugs are unique kebab-case', () => {
    const slugs = KNOWN_DATA_TYPES.map((d) => d.dataType);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.every((s) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s))).toBe(true);
  });
});

describe('guard ALLOWED_CIDRS=off', () => {
  const base = { secretFromPath: 'abc', expectedSecret: 'abc', clientIp: '8.8.8.8' };
  it('skips the IP allowlist when set to off', () => {
    expect(verifyAccess({ ...base, allowedCidrs: 'off' })).toEqual({ ok: true });
  });
  it('still enforces the secret when off', () => {
    expect(verifyAccess({ ...base, secretFromPath: 'nope', allowedCidrs: 'off' }).ok).toBe(false);
  });
  it('still blocks foreign IPs when a range is set', () => {
    expect(verifyAccess({ ...base, allowedCidrs: '160.79.104.0/21' }).ok).toBe(false);
  });
});
