import { describe, expect, it } from 'vitest';
import React, { useState } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { aircraftPresets } from '@/data/aircraftPresets';
import { applyNavLogToPlan, computeNavLog } from '@/pages/planning/nav/computeNavLog';
import { fromPlanDocument, toPlanDocument } from '@/utils/planDocument';
import { FlightSummary } from '@/pages/planning/components/flight/FlightSummary';
import { segmentOverrideKey } from '@/pages/planning/nav/navPoints';
import type { FlightPlan, SegmentOverride } from '@/types';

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
function Harness({
  brief,
  altitude,
  initialOverrides,
}: {
  brief: boolean;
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

const speeds = (log: ReturnType<typeof compute>) => log.segments.map((s) => `${s.phase}:${s.speed}`);
const casValues = (container: HTMLElement) => rows(container).map((x) => x.cas.value);
const row = (container: HTMLElement, phase: string) => rows(container).find((x) => x.phase === phase)!.cas;
const KEY = 'MBE->KMC';

describe('computeNavLog：CAS の上書きは行（上昇・巡航・降下）ごと', () => {
  it('上書きがなければ、上昇・降下は機体の CAS（300kt）、巡航は計画の速度（250）', () => {
    expect(speeds(compute(30000))).toEqual(['climb:300', 'descent:300']);
    expect(speeds(compute(3000))).toEqual(['climb:300', 'cruise:250', 'descent:300']);
  });

  it('上昇の行の上書きは上昇の行だけに効く', () => {
    expect(speeds(compute(3000, { [KEY]: { climbCasKt: 200 } }))).toEqual(['climb:200', 'cruise:250', 'descent:300']);
    expect(speeds(compute(30000, { [KEY]: { climbCasKt: 200 } }))).toEqual(['climb:200', 'descent:300']);
  });

  it('降下の行の上書きは降下の行だけに効く', () => {
    expect(speeds(compute(3000, { [KEY]: { descentCasKt: 200 } }))).toEqual(['climb:300', 'cruise:250', 'descent:200']);
    expect(speeds(compute(30000, { [KEY]: { descentCasKt: 200 } }))).toEqual(['climb:300', 'descent:200']);
  });

  it('巡航の行の上書きは巡航の行だけに効く', () => {
    expect(speeds(compute(3000, { [KEY]: { cruiseCasKt: 200 } }))).toEqual(['climb:300', 'cruise:200', 'descent:300']);
  });

  it('0・負・NaN の上書きは無視して既定値を使う', () => {
    expect(speeds(compute(3000, { [KEY]: { climbCasKt: 0, cruiseCasKt: -5, descentCasKt: NaN } }))).toEqual([
      'climb:300',
      'cruise:250',
      'descent:300',
    ]);
  });
});

describe('古い形式（区間単位の casKt）の保存データ', () => {
  it('巡航行の上書きとして読む（上昇・降下は機体の CAS のまま）', () => {
    expect(speeds(compute(3000, { [KEY]: { casKt: 200 } }))).toEqual(['climb:300', 'cruise:200', 'descent:300']);
    expect(speeds(compute(30000, { [KEY]: { casKt: 200 } }))).toEqual(['climb:300', 'descent:300']);
  });

  it('新しい cruiseCasKt があれば旧 casKt より優先する', () => {
    expect(speeds(compute(3000, { [KEY]: { casKt: 200, cruiseCasKt: 180 } }))).toEqual([
      'climb:300',
      'cruise:180',
      'descent:300',
    ]);
  });

  it('保存形式（PlanDocument の JSON）を往復しても読めて、落ちない', () => {
    const legacy = { ...planBase(3000), segmentOverrides: { [KEY]: { casKt: 200, altitudeFt: 4000 } } } as FlightPlan;
    const json = JSON.parse(JSON.stringify(toPlanDocument(legacy)));
    const loaded = fromPlanDocument(json)!;
    expect(loaded.segmentOverrides).toEqual({ [KEY]: { casKt: 200, altitudeFt: 4000 } });
    const log = computeNavLog({ plan: loaded, points: mbeKmc, includeVerticalProfile: true, preset: aircraftPresets[0] });
    expect(speeds(log)).toEqual(['climb:300', 'cruise:200', 'descent:300']);
    // segmentOverrides がない古い保存でも落ちない
    const none = fromPlanDocument(JSON.parse(JSON.stringify(toPlanDocument(planBase(3000)))))!;
    expect(none.segmentOverrides).toBeUndefined();
  });
});

describe('NavLog CAS 入力欄', () => {
  it('上昇の行で "2"→"20"→"200" と打つと、上昇の行だけが変わる', () => {
    const { container } = render(<Harness brief={false} altitude={3000} />);
    expect(rows(container).map((x) => x.phase)).toEqual(['climb', 'cruise', 'descent']);
    for (const v of ['2', '20', '200']) {
      fireEvent.change(row(container, 'climb'), { target: { value: v } });
      expect(row(container, 'climb').value).toBe(v);
    }
    expect(casValues(container)).toEqual(['200', '250', '300']);
  });

  it('降下の行で打つと、降下の行だけが変わる', () => {
    const { container } = render(<Harness brief={false} altitude={3000} />);
    fireEvent.change(row(container, 'descent'), { target: { value: '200' } });
    expect(casValues(container)).toEqual(['300', '250', '200']);
  });

  it('巡航の行で打つと、巡航の行だけが変わる', () => {
    const { container } = render(<Harness brief={false} altitude={3000} />);
    fireEvent.change(row(container, 'cruise'), { target: { value: '200' } });
    expect(casValues(container)).toEqual(['300', '200', '300']);
  });

  it('高度 30000ft（上昇・降下だけの行）でも、打った行だけが変わる', () => {
    const { container } = render(<Harness brief={false} altitude={30000} />);
    fireEvent.change(row(container, 'climb'), { target: { value: '200' } });
    expect(casValues(container)).toEqual(['200', '300']);
  });

  it('一度空にしても戻らず、打ち直せる（空の間は既定値を placeholder に出し、上書きは消える）', () => {
    const { container } = render(<Harness brief={false} altitude={3000} />);
    const climb = row(container, 'climb');
    fireEvent.change(climb, { target: { value: '200' } });
    fireEvent.change(climb, { target: { value: '' } });
    expect(climb.value).toBe('');
    expect(climb.placeholder).toBe('300');
    for (const v of ['1', '15', '150']) {
      fireEvent.change(climb, { target: { value: v } });
      expect(climb.value).toBe(v);
    }
    fireEvent.blur(climb);
    expect(casValues(container)).toEqual(['150', '250', '300']);
  });

  it('空のままフォーカスを外すと、その行は既定値に戻り、ほかの行は変わらない', () => {
    const { container } = render(<Harness brief={false} altitude={3000} />);
    fireEvent.change(row(container, 'descent'), { target: { value: '220' } });
    fireEvent.change(row(container, 'descent'), { target: { value: '' } });
    fireEvent.blur(row(container, 'descent'));
    expect(casValues(container)).toEqual(['300', '250', '300']);
  });

  it('旧形式の上書きがある計画：巡航の行に出て、空にすると旧値が戻らず既定値に戻る', () => {
    const { container } = render(
      <Harness brief={false} altitude={3000} initialOverrides={{ [KEY]: { casKt: 200 } }} />,
    );
    expect(casValues(container)).toEqual(['300', '200', '300']);
    fireEvent.change(row(container, 'cruise'), { target: { value: '' } });
    fireEvent.blur(row(container, 'cruise'));
    expect(casValues(container)).toEqual(['300', '250', '300']);
  });

  it('ブリーフィングモードでは CAS・高度の欄が読み取り専用で、打っても変わらない', () => {
    const { container } = render(<Harness brief altitude={3000} />);
    const r = rows(container);
    expect(r.length).toBe(3);
    for (const x of r) {
      expect(x.cas).toHaveAttribute('readonly');
      expect(x.alt).toHaveAttribute('readonly');
    }
    fireEvent.change(r[0].cas, { target: { value: '200' } });
    fireEvent.change(r[1].cas, { target: { value: '200' } });
    expect(casValues(container)).toEqual(['300', '250', '300']);
  });

  it('計画モードでは読み取り専用にならない', () => {
    const { container } = render(<Harness brief={false} altitude={3000} />);
    for (const x of rows(container)) {
      expect(x.cas).not.toHaveAttribute('readonly');
      expect(x.alt).not.toHaveAttribute('readonly');
    }
  });
});
