import { describe, expect, it } from 'vitest';
import { wmm2025DeclinationEastDeg, wmm2025DeclinationWestDeg } from '../../utils/wmm2025Declination';

/** NOAA WMM2025 @ 2025.0, sea level — east-positive declination (°). */
const NOAA_REFERENCE_EAST_DEG: Array<{ id: string; lat: number; lon: number; eastDeg: number; tol: number }> =
  [
    { id: 'Rome-GRO-VOR', lat: 42.7597, lon: 11.0717, eastDeg: 3.71949922029888, tol: 0.05 },
    { id: 'Tokyo-RJTT', lat: 35.549678, lon: 139.786958, eastDeg: -7.810977298662555, tol: 0.05 },
    { id: 'Honolulu', lat: 21.3187, lon: -157.9225, eastDeg: 9.342729524386142, tol: 0.05 },
    { id: 'London', lat: 51.47, lon: -0.4543, eastDeg: 0.8008767186438744, tol: 0.05 },
  ];

describe('wmm2025Declination', () => {
  for (const ref of NOAA_REFERENCE_EAST_DEG) {
    it(`${ref.id} matches NOAA reference within ${ref.tol}°`, () => {
      const gotEast = wmm2025DeclinationEastDeg(ref.lat, ref.lon, 2025.0);
      expect(gotEast).toBeCloseTo(ref.eastDeg, 1);
      expect(Math.abs(gotEast - ref.eastDeg)).toBeLessThanOrEqual(ref.tol);
      expect(wmm2025DeclinationWestDeg(ref.lat, ref.lon, 2025.0)).toBeCloseTo(-ref.eastDeg, 1);
    });
  }

  it('returns finite declination at high northern latitude', () => {
    expect(Number.isFinite(wmm2025DeclinationWestDeg(70, 25))).toBe(true);
  });
});