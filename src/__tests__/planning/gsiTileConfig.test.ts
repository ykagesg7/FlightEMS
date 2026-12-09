import { describe, expect, it } from 'vitest';
import {
  GSI_DEM_PNG_MIN_LEVEL,
  GSI_RASTER_MAP_MIN_LEVEL,
  GSI_RASTER_MAP_MAX_LEVEL,
  GSI_PALE_MAP_URL,
  GSI_SEAMLESS_PHOTO_MIN_LEVEL,
  gsiSeamlessPhotoImageryOptions,
  gsiDemTileIntersectsJapanBounds,
  shouldFetchGsiDemNetworkTile,
} from '../../pages/planning/components/flight/flightViewer3d/gsiTileConfig';

describe('gsiTileConfig', () => {
  it('skips network fetch for dem level 0 but allows higher levels', () => {
    expect(shouldFetchGsiDemNetworkTile(0)).toBe(false);
    expect(shouldFetchGsiDemNetworkTile(GSI_DEM_PNG_MIN_LEVEL)).toBe(true);
  });

  it('documents 2D pale map zoom 5–18 per GSI tile list', () => {
    expect(GSI_PALE_MAP_URL).toContain('/xyz/pale/');
    expect(GSI_RASTER_MAP_MIN_LEVEL).toBe(5);
    expect(GSI_RASTER_MAP_MAX_LEVEL).toBe(18);
  });

  it('sets seamlessphoto minimumLevel to GSI documented min zoom', () => {
    expect(gsiSeamlessPhotoImageryOptions.minimumLevel).toBe(GSI_SEAMLESS_PHOTO_MIN_LEVEL);
    expect(gsiSeamlessPhotoImageryOptions.minimumLevel).toBeGreaterThanOrEqual(2);
    expect(gsiSeamlessPhotoImageryOptions.rectangle).toBeDefined();
  });
});

describe('gsiDemTileIntersectsJapanBounds', () => {
  // 2026-12-05 本番で 404 になった dem_png 19 件（console_errors.txt）
  const outOfJapan: Array<[number, number, number]> = [
    [1, 1, 1],
    [2, 3, 0],
    [2, 2, 1],
    [2, 2, 0],
    [5, 27, 10],
  ];
  const insideJapanIncludingNotoSea: Array<[number, number, number]> = [
    [3, 6, 2],
    [4, 13, 7],
    [5, 27, 11],
    [7, 112, 48],
    [7, 111, 49],
    [7, 111, 48],
    [8, 224, 99],
    [8, 224, 98],
    [9, 449, 199],
    [9, 449, 198],
    [10, 899, 398],
    [10, 899, 399],
    [11, 1799, 800],
    [12, 3600, 1600],
  ];

  it('skips the 404 tiles that lie outside GSI_JAPAN_BOUNDS', () => {
    expect(outOfJapan.length + insideJapanIncludingNotoSea.length).toBe(19);
    for (const [z, x, y] of outOfJapan) {
      expect(gsiDemTileIntersectsJapanBounds(z, x, y), `${z}/${x}/${y}`).toBe(false);
    }
  });

  it('still fetches tiles inside the bounds (Noto area and tiles partly overlapping Japan)', () => {
    for (const [z, x, y] of insideJapanIncludingNotoSea) {
      expect(gsiDemTileIntersectsJapanBounds(z, x, y), `${z}/${x}/${y}`).toBe(true);
    }
    // 本州の陸域タイル（dem_png z14）
    expect(gsiDemTileIntersectsJapanBounds(14, 14468, 6424)).toBe(true);
  });
});
