import { describe, expect, it } from 'vitest';
import React, { useState } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { aircraftPresets } from '@/data/aircraftPresets';
import { applyNavLogToPlan, computeNavLog } from '@/pages/planning/nav/computeNavLog';
import { FlightSummary } from '@/pages/planning/components/flight/FlightSummary';
import { segmentOverrideKey } from '@/pages/planning/nav/navPoints';
import type { FlightPlan } from '@/types';

type Point = { id: string; latitude: number; longitude: number; elevationFt?: number };
const mbeKmc: Point[] = [
  { id: 'MBE', latitude: 36.156, longitude: 137.9198, elevationFt: 0 },
  { id: 'KMC', latitude: 36.3965, longitude: 136.4051, elevationFt: 0 },
];

function planBase(altitude: number): FlightPlan {
  return {
    waypoints: [],
    speed: 250,
    altitude,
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
  } as unknown as FlightPlan;
}

function compute(altitude: number, segmentOverrides?: FlightPlan['segmentOverrides'], points = mbeKmc) {
  return computeNavLog({
    plan: { ...planBase(altitude), segmentOverrides },
    points,
    includeVerticalProfile: true,
    preset: aircraftPresets[0],
  });
}

/** PlanningTab と同じ流れ：computeNavLog → applyNavLogToPlan → FlightSummary。brief=true で処理を渡さない */
function Harness({ brief, altitude }: { brief: boolean; altitude: number }) {
  const [plan, setPlan] = useState<FlightPlan>(planBase(altitude));
  const shown = applyNavLogToPlan(
    plan,
    computeNavLog({ plan, points: mbeKmc, includeVerticalProfile: true, preset: aircraftPresets[0] }),
  );
  const onSeg = (from: string, to: string, patch: { casKt?: number; altitudeFt?: number }) => {
    const key = segmentOverrideKey(from, to);
    setPlan((prev) => ({
      ...prev,
      segmentOverrides: {
        ...prev.segmentOverrides,
        [key]: { ...prev.segmentOverrides?.[key], ...patch },
      },
    }));
  };
  return <FlightSummary flightPlan={shown} onSegmentOverrideChange={brief ? undefined : onSeg} />;
}

function rows(container: HTMLElement) {
  return Array.from(container.querySelectorAll('tbody tr')).map((r) => {
    const tds = r.querySelectorAll('td');
    return {
      phase: tds[2].textContent ?? '',
      cas: tds[3].querySelector('input') as HTMLInputElement,
      alt: tds[6].querySelector('input') as HTMLInputElement,
    };
  });
}

describe('NavLog CAS：上昇・降下の行でも打った CAS を優先', () => {
  it('上書きがなければ上昇・降下は機体の上昇・降下 CAS（300kt）のまま', () => {
    const segs = compute(30000).segments;
    expect(segs.map((s) => s.phase)).toEqual(['climb', 'descent']);
    expect(segs.map((s) => s.speed)).toEqual([300, 300]);
    const low = compute(3000).segments;
    expect(low.map((s) => s.phase)).toEqual(['climb', 'cruise', 'descent']);
    expect(low.map((s) => s.speed)).toEqual([300, 250, 300]);
  });

  it('区間の上書きがあれば上昇・降下の行にも効く', () => {
    const segs = compute(30000, { 'MBE->KMC': { casKt: 200 } }).segments;
    expect(segs.map((s) => s.speed)).toEqual([200, 200]);
  });
});

describe('NavLog CAS 入力欄', () => {
  it('上昇・降下の行で "2"→"20"→"200" と打つと、その行に反映される', () => {
    const { container } = render(<Harness brief={false} altitude={30000} />);
    const r = rows(container);
    expect(r.map((x) => x.phase)).toEqual(['climb', 'descent']);
    for (const v of ['2', '20', '200']) {
      fireEvent.change(r[0].cas, { target: { value: v } });
      expect(r[0].cas.value).toBe(v);
    }
    // 同じ区間の降下の行にも効く（上書きは区間単位）
    expect(rows(container).map((x) => x.cas.value)).toEqual(['200', '200']);
  });

  it('一度空にしても 250/300 に戻らず、打ち直せる', () => {
    const { container } = render(<Harness brief={false} altitude={30000} />);
    const climb = rows(container)[0].cas;
    fireEvent.change(climb, { target: { value: '200' } });
    expect(climb.value).toBe('200');
    fireEvent.change(climb, { target: { value: '' } });
    expect(climb.value).toBe('');
    // 空のときは既定値（機体の上昇 CAS 300）を placeholder で薄く見せる
    expect(climb.placeholder).toBe('300');
    for (const v of ['1', '15', '150']) {
      fireEvent.change(climb, { target: { value: v } });
      expect(climb.value).toBe(v);
    }
    fireEvent.blur(climb);
    expect(rows(container).map((x) => x.cas.value)).toEqual(['150', '150']);
  });

  it('空のままフォーカスを外すと既定値の表示に戻る', () => {
    const { container } = render(<Harness brief={false} altitude={3000} />);
    const cruise = rows(container).find((x) => x.phase === 'cruise')!.cas;
    fireEvent.change(cruise, { target: { value: '220' } });
    expect(cruise.value).toBe('220');
    fireEvent.change(cruise, { target: { value: '' } });
    expect(cruise.value).toBe('');
    fireEvent.blur(cruise);
    expect(rows(container).find((x) => x.phase === 'cruise')!.cas.value).toBe('250');
  });

  it('ブリーフィングモードでは CAS・高度の欄が読み取り専用', () => {
    const { container } = render(<Harness brief altitude={3000} />);
    const r = rows(container);
    expect(r.length).toBeGreaterThan(0);
    for (const x of r) {
      expect(x.cas).toHaveAttribute('readonly');
      expect(x.alt).toHaveAttribute('readonly');
    }
    fireEvent.change(r[1].cas, { target: { value: '200' } });
    expect(rows(container).map((x) => x.cas.value)).toEqual(['300', '250', '300']);
  });

  it('計画モードでは読み取り専用にならない', () => {
    const { container } = render(<Harness brief={false} altitude={3000} />);
    for (const x of rows(container)) {
      expect(x.cas).not.toHaveAttribute('readonly');
      expect(x.alt).not.toHaveAttribute('readonly');
    }
  });
});
