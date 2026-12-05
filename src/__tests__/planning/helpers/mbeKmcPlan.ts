import { aircraftPresets } from '../../../data/aircraftPresets';
import { applyNavLogToPlan, computeNavLog } from '../../../pages/planning/nav/computeNavLog';
import type { FlightPlan } from '../../../types';

/** 実際の座標：松本 MBE → 小松 KMC、計画高度 3000 ft（NAVAID 2点＋NavLog 区間） */
export function mbeKmcPlan3000ft(): FlightPlan {
  const log = computeNavLog({
    plan: {
      speed: 120,
      altitude: 3000,
      departureTime: '10:00',
      groundTempC: 15,
      groundElevationFt: 0,
      aircraftId: 't4',
      initialFuelLb: 5000,
      taxiFuelLb: 200,
      reserveFuelLb: 800,
      cruiseFuelFlowLbPerHr: 2200,
    },
    points: [
      { id: 'MBE', latitude: 36.156, longitude: 137.9198, elevationFt: 0 },
      { id: 'KMC', latitude: 36.3965, longitude: 136.4051, elevationFt: 0 },
    ],
    includeVerticalProfile: false,
    preset: aircraftPresets[0],
  });
  return applyNavLogToPlan(
    {
      waypoints: [
        { id: 'MBE', latitude: 36.156, longitude: 137.9198, name: 'MBE', type: 'navaid', coordinates: [137.9198, 36.156] },
        { id: 'KMC', latitude: 36.3965, longitude: 136.4051, name: 'KMC', type: 'navaid', coordinates: [136.4051, 36.3965] },
      ],
      speed: 120,
      altitude: 3000,
      departureTime: '10:00',
      groundTempC: 15,
      groundElevationFt: 0,
      totalDistance: 0,
      ete: '',
      eta: '',
      tas: 0,
      mach: 0,
      routeSegments: [],
      aircraftId: 't4',
      initialFuelLb: 5000,
      taxiFuelLb: 200,
      reserveFuelLb: 800,
      cruiseFuelFlowLbPerHr: 2200,
    },
    log,
  );
}

/** タイル URL（…/z/x/y.png）の西端経度 */
export function tileWestLonFromUrl(url: string): number | null {
  const m = url.match(/\/(\d+)\/(\d+)\/(\d+)\.png/);
  if (!m) return null;
  const z = Number(m[1]);
  const x = Number(m[2]);
  return (x / 2 ** z) * 360 - 180;
}
