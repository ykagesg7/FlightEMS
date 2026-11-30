import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const GRID_PATH = join(process.cwd(), 'src/utils/data/gsiGeomag2020DeclinationWest.u16');

function validGridBuffer(): ArrayBuffer {
  const raw = readFileSync(GRID_PATH);
  return raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
}

/** 修正前のクランプ挙動（日本格子西端の経度に寄せた値） */
function legacyClampedGsiWestDeg(lat: number, lon: number, gsiWest: (a: number, b: number) => number): number {
  return gsiWest(lat, 120.05);
}

describe('japanMagneticVariation outside GSI grid', () => {
  beforeEach(() => {
    vi.stubEnv('GSI_GEOMAG_USE_FETCH', 'true');
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  async function loadGrid() {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/octet-stream' }),
        arrayBuffer: async () => validGridBuffer(),
      }),
    );
    const gsi = await import('../../utils/gsiGeomag2020DeclinationWest');
    gsi.__resetGsiGeomag2020GridForTests();
    await gsi.initGsiGeomag2020DeclinationGrid();
    return gsi;
  }

  it('keeps Japan in-grid values unchanged vs direct GSI lookup', async () => {
    await loadGrid();
    const japan = await import('../../utils/japanMagneticVariation');
    const cases = [
      { name: 'Tokyo', lat: 35.549678, lon: 139.786958 },
      { name: 'Naha', lat: 26.2, lon: 127.65 },
      { name: 'Sapporo', lat: 43.0, lon: 141.4 },
    ] as const;
    for (const c of cases) {
      const direct = japan.interpolateJapanMagneticVariationWestDeg(c.lat, c.lon);
      expect(japan.isJapanGsiMagneticGridLocation(c.lat, c.lon)).toBe(true);
      expect(direct).toBeCloseTo(
        (await import('../../utils/gsiGeomag2020DeclinationWest')).gsiGeomag2020DeclinationWestDeg(c.lat, c.lon),
        6,
      );
    }
  });

  it('Rome (GRO VOR) does not use Japan grid edge declination', async () => {
    const gsi = await loadGrid();
    const japan = await import('../../utils/japanMagneticVariation');
    const lat = 42.7597;
    const lon = 11.0717;
    expect(japan.isJapanGsiMagneticGridLocation(lat, lon)).toBe(false);
    const got = japan.interpolateJapanMagneticVariationWestDeg(lat, lon);
    const wrong = legacyClampedGsiWestDeg(lat, lon, gsi.gsiGeomag2020DeclinationWestDeg);
    expect(Math.abs(got - wrong)).toBeGreaterThan(5);
    expect(got).toBeCloseTo(-3.71949922029888, 1);
  });
});