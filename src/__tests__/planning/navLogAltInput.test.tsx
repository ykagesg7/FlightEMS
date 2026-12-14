import { describe, expect, it } from 'vitest';
import React, { useState } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { aircraftPresets } from '@/data/aircraftPresets';
import { applyNavLogToPlan, computeNavLog } from '@/pages/planning/nav/computeNavLog';
import { FlightSummary } from '@/pages/planning/components/flight/FlightSummary';
import { segmentOverrideKey } from '@/pages/planning/nav/navPoints';
import type { FlightPlan, SegmentOverride } from '@/types';

type Point = { id: string; latitude: number; longitude: number; elevationFt?: number };
const mbeKmc: Point[] = [
  { id: 'MBE', latitude: 36.156, longitude: 137.9198, elevationFt: 0 },
  { id: 'KMC', latitude: 36.3965, longitude: 136.4051, elevationFt: 0 },
];
const KEY = 'MBE->KMC';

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

function compute(altitude: number, segmentOverrides?: FlightPlan['segmentOverrides']) {
  return computeNavLog({
    plan: { ...planBase(altitude), segmentOverrides },
    points: mbeKmc,
    includeVerticalProfile: true,
    preset: aircraftPresets[0],
  });
}

/** PlanningTab と同じ流れ：computeNavLog → applyNavLogToPlan → FlightSummary */
function Harness({
  brief = false,
  altitude,
  initialOverrides,
}: {
  brief?: boolean;
  altitude: number;
  initialOverrides?: FlightPlan['segmentOverrides'];
}) {
  const [plan, setPlan] = useState<FlightPlan>({ ...planBase(altitude), segmentOverrides: initialOverrides });
  const shown = applyNavLogToPlan(
    plan,
    computeNavLog({ plan, points: mbeKmc, includeVerticalProfile: true, preset: aircraftPresets[0] }),
  );
  const onSeg = (from: string, to: string, patch: Partial<SegmentOverride>) => {
    const key = segmentOverrideKey(from, to);
    setPlan((prev) => ({
      ...prev,
      segmentOverrides: {
        ...prev.segmentOverrides,
        [key]: { ...prev.segmentOverrides?.[key], ...patch },
      },
    }));
  };
  return (
    <>
      <FlightSummary flightPlan={shown} onSegmentOverrideChange={brief ? undefined : onSeg} />
      <output data-testid="overrides">{JSON.stringify(plan.segmentOverrides ?? {})}</output>
    </>
  );
}

function rows(container: HTMLElement) {
  return Array.from(container.querySelectorAll('tbody tr')).map((r) => {
    const tds = r.querySelectorAll('td');
    return {
      phase: tds[2].textContent ?? '',
      alt: tds[6].querySelector('input') as HTMLInputElement,
      altCell: tds[6],
    };
  });
}
const altRow = (container: HTMLElement, phase: string) => rows(container).find((x) => x.phase === phase)!.alt;
const altValues = (container: HTMLElement) => rows(container).map((x) => x.alt.value);

describe('computeNavLog：区間の高度（altitudeFt）の上書き', () => {
  it('上昇・巡航・降下のどの行にも、区間の目標高度（打った値）を持たせる', () => {
    const log = compute(3000, { [KEY]: { altitudeFt: 5000 } });
    expect(log.segments.map((s) => s.phase)).toEqual(['climb', 'cruise', 'descent']);
    expect(log.segments.map((s) => s.targetAltitudeFt)).toEqual([5000, 5000, 5000]);
  });

  it('上書きがなければ、計画の高度が目標高度になる', () => {
    expect(compute(3000).segments.map((s) => s.targetAltitudeFt)).toEqual([3000, 3000, 3000]);
  });

  it('segment.altitude（上昇・降下行の平均高度。3D・出力が使う）は変えない', () => {
    const log = compute(3000);
    expect(log.segments.map((s) => s.altitude)).toEqual([1500, 3000, 1500]);
  });
});

describe('NavLog 高度入力欄：TOC/TOD を含む区間', () => {
  it('上昇の行で "5"→"50"→"500"→"5000" と打つと、そのまま表示され、区間の高度になる', () => {
    const { container, getByTestId } = render(<Harness altitude={3000} />);
    expect(rows(container).map((x) => x.phase)).toEqual(['climb', 'cruise', 'descent']);
    for (const v of ['5', '50', '500', '5000']) {
      fireEvent.change(altRow(container, 'climb'), { target: { value: v } });
      expect(altRow(container, 'climb').value).toBe(v);
    }
    expect(JSON.parse(getByTestId('overrides').textContent!)[KEY].altitudeFt).toBe(5000);
    // 同じ区間の行はみな、その区間の高度（5000）を指す
    fireEvent.blur(altRow(container, 'climb'));
    expect(altValues(container)).toEqual(['5000', '5000', '5000']);
  });

  it('降下の行で打っても、そのまま表示され、区間の高度になる', () => {
    const { container, getByTestId } = render(<Harness altitude={3000} />);
    for (const v of ['4', '40', '400', '4000']) {
      fireEvent.change(altRow(container, 'descent'), { target: { value: v } });
      expect(altRow(container, 'descent').value).toBe(v);
    }
    expect(JSON.parse(getByTestId('overrides').textContent!)[KEY].altitudeFt).toBe(4000);
  });

  it('巡航の行で打つと、そのまま表示される', () => {
    const { container } = render(<Harness altitude={3000} />);
    fireEvent.change(altRow(container, 'cruise'), { target: { value: '4500' } });
    expect(altRow(container, 'cruise').value).toBe('4500');
  });

  it('高度 30000ft（上昇・降下だけの行）でも、上昇の行で打った値がそのまま表示される', () => {
    const { container } = render(<Harness altitude={30000} />);
    expect(rows(container).map((x) => x.phase)).toEqual(['climb', 'descent']);
    for (const v of ['2', '25', '250', '2500', '25000']) {
      fireEvent.change(altRow(container, 'climb'), { target: { value: v } });
      expect(altRow(container, 'climb').value).toBe(v);
    }
    fireEvent.blur(altRow(container, 'climb'));
    expect(altValues(container)).toEqual(['25000', '25000']);
  });

  it('一度空にしても戻らず（上書きは消える）、打ち直せる。空のままフォーカスを外すと計画の高度に戻る', () => {
    const { container, getByTestId } = render(<Harness altitude={3000} />);
    const climb = altRow(container, 'climb');
    fireEvent.change(climb, { target: { value: '5000' } });
    fireEvent.change(climb, { target: { value: '' } });
    expect(climb.value).toBe('');
    expect(climb.placeholder).toBe('3000');
    expect(JSON.parse(getByTestId('overrides').textContent!)[KEY].altitudeFt).toBeUndefined();
    for (const v of ['6', '60', '600']) {
      fireEvent.change(climb, { target: { value: v } });
      expect(climb.value).toBe(v);
    }
    fireEvent.change(climb, { target: { value: '' } });
    fireEvent.blur(climb);
    expect(altValues(container)).toEqual(['3000', '3000', '3000']);
  });

  it('数字以外は受け付けず、上書きを変えない', () => {
    const { container, getByTestId } = render(<Harness altitude={3000} />);
    fireEvent.change(altRow(container, 'climb'), { target: { value: '5000' } });
    fireEvent.change(altRow(container, 'climb'), { target: { value: '50a' } });
    expect(JSON.parse(getByTestId('overrides').textContent!)[KEY].altitudeFt).toBe(5000);
  });

  it('上昇・降下の行には、その行の実際の高度の動き（開始→終了）を小さく添える', () => {
    const { container } = render(<Harness altitude={3000} />);
    const r = rows(container);
    expect(r[0].altCell.textContent).toContain('0→3000');
    expect(r[1].altCell.textContent).not.toContain('→');
    expect(r[2].altCell.textContent).toContain('3000→0');
  });

  it('旧保存（altitudeFt だけ入った計画）を開いても、その高度が出る', () => {
    const { container } = render(<Harness altitude={3000} initialOverrides={{ [KEY]: { altitudeFt: 4000 } }} />);
    expect(altValues(container)).toEqual(['4000', '4000', '4000']);
  });

  it('ブリーフィングモードでは高度欄が読み取り専用で、打っても変わらない', () => {
    const { container } = render(<Harness brief altitude={3000} />);
    for (const x of rows(container)) expect(x.alt).toHaveAttribute('readonly');
    fireEvent.change(altRow(container, 'climb'), { target: { value: '5000' } });
    expect(altValues(container)).toEqual(['3000', '3000', '3000']);
  });
});
