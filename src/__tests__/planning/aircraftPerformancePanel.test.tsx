import { describe, expect, it } from 'vitest';
import React, { useState } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { aircraftPresets } from '@/data/aircraftPresets';
import { computeNavLog } from '@/pages/planning/nav/computeNavLog';
import { AircraftPerformancePanel } from '@/pages/planning/components/flight/AircraftPerformancePanel';
import { createInitialFlightPlan } from '@/pages/planning/createInitialFlightPlan';
import type { FlightPlan } from '@/types';

const t4 = aircraftPresets[0];
const points = [
  { id: 'MBE', latitude: 36.156, longitude: 137.9198, elevationFt: 0 },
  { id: 'KMC', latitude: 36.3965, longitude: 136.4051, elevationFt: 0 },
];

/** 画面と同じ初期計画（巡航 FF・タキシー・予備が計画側に入っている）で NavLog を作る */
function logFor(patch: Partial<FlightPlan>) {
  const plan = { ...createInitialFlightPlan(), altitude: 3000, ...patch };
  return computeNavLog({ plan, points, includeVerticalProfile: true, preset: t4 });
}
const ffs = (log: ReturnType<typeof logFor>) => log.segments.map((s) => [s.phase, s.fuelFlowLbPerHr]);

describe('機体性能の上書きが NavLog に効く', () => {
  it('巡航 FF の上書きは、計画に巡航 FF が入っていても巡航の行に効く', () => {
    expect(ffs(logFor({}))).toEqual([['climb', 4000], ['cruise', 2200], ['descent', 2000]]);
    expect(ffs(logFor({ performanceOverrides: { cruiseFuelFlowLbPerHr: 2600 } }))).toEqual([
      ['climb', 4000],
      ['cruise', 2600],
      ['descent', 2000],
    ]);
  });

  it('上昇・降下の FF の上書きも効く', () => {
    expect(
      ffs(logFor({ performanceOverrides: { climbFuelFlowLbPerHr: 4400, descentFuelFlowLbPerHr: 1500 } })),
    ).toEqual([['climb', 4400], ['cruise', 2200], ['descent', 1500]]);
  });

  it('巡航 FF の上書きを消すと、計画の値（2200）に戻る', () => {
    expect(ffs(logFor({ performanceOverrides: undefined }))[1]).toEqual(['cruise', 2200]);
  });

  it('タキシー・予備・代替の燃料を変えると、残燃料に出る', () => {
    const base = logFor({});
    const more = logFor({ taxiFuelLb: 300, reserveFuelLb: 900, alternateFuelLb: 500 });
    expect(base.totalFuelUsedLb - more.totalFuelUsedLb).toBeCloseTo(-100, 5);
    expect(more.reserveFuelLb).toBe(900);
    expect(more.alternateFuelLb).toBe(500);
  });
});

function Harness({ initial }: { initial?: Partial<FlightPlan> }) {
  const [plan, setPlan] = useState<FlightPlan>({ ...createInitialFlightPlan(), ...initial });
  return (
    <>
      <AircraftPerformancePanel flightPlan={plan} setFlightPlan={setPlan} preset={t4} />
      <output data-testid="plan">
        {JSON.stringify({
          o: plan.performanceOverrides ?? null,
          taxi: plan.taxiFuelLb ?? null,
          res: plan.reserveFuelLb ?? null,
          alt: plan.alternateFuelLb ?? null,
        })}
      </output>
    </>
  );
}
const state = (el: HTMLElement) => JSON.parse(el.textContent!);
const field = (c: HTMLElement, key: string) => c.querySelector(`#perf-${key}`) as HTMLInputElement;

describe('機体性能パネル', () => {
  it('小数（クロスオーバー 0.65）を、先頭の 0 から順に打てる', () => {
    const { container, getByTestId } = render(<Harness />);
    const input = field(container, 'climbMach');
    for (const v of ['0', '0.', '0.6', '0.65']) {
      fireEvent.change(input, { target: { value: v } });
      expect(input.value).toBe(v);
    }
    expect(state(getByTestId('plan')).o.climbMach).toBe(0.65);
  });

  it('整数を 1 桁ずつ打てる。空にしても戻らず、上書きが消える。空のままフォーカスを外すと既定値の表示に戻る', () => {
    const { container, getByTestId } = render(<Harness />);
    const input = field(container, 'climbRateFpm');
    for (const v of ['2', '25', '250', '2500']) {
      fireEvent.change(input, { target: { value: v } });
      expect(input.value).toBe(v);
    }
    expect(state(getByTestId('plan')).o.climbRateFpm).toBe(2500);
    fireEvent.change(input, { target: { value: '' } });
    expect(input.value).toBe('');
    expect(input.placeholder).toBe('3000');
    expect(state(getByTestId('plan')).o).toBeNull();
    fireEvent.blur(input);
    expect(input.value).toBe('');
  });

  it('燃料（タキシー・予備・代替）を打てて、計画の燃料欄に入る', () => {
    const { container, getByTestId } = render(<Harness />);
    fireEvent.change(field(container, 'taxiFuelLb'), { target: { value: '300' } });
    fireEvent.change(field(container, 'reserveFuelLb'), { target: { value: '900' } });
    fireEvent.change(field(container, 'alternateFuelLb'), { target: { value: '500' } });
    const s = state(getByTestId('plan'));
    expect([s.taxi, s.res, s.alt]).toEqual([300, 900, 500]);
    expect(field(container, 'taxiFuelLb').value).toBe('300');
  });

  it('燃料欄を空にして外すと、機体既定の値（タキシー200・予備800・代替400）に戻る', () => {
    const { container, getByTestId } = render(<Harness initial={{ taxiFuelLb: 300, reserveFuelLb: 900, alternateFuelLb: 500 }} />);
    expect(field(container, 'taxiFuelLb').value).toBe('300');
    for (const key of ['taxiFuelLb', 'reserveFuelLb', 'alternateFuelLb']) {
      fireEvent.change(field(container, key), { target: { value: '' } });
      fireEvent.blur(field(container, key));
    }
    const s = state(getByTestId('plan'));
    expect([s.taxi, s.res, s.alt]).toEqual([200, 800, 400]);
  });

  it('「既定に戻す」で、上書きと燃料の変更がすべて機体既定に戻る', () => {
    const { container, getByTestId, getByText } = render(
      <Harness initial={{ performanceOverrides: { climbCasKt: 280 }, taxiFuelLb: 300 }} />,
    );
    fireEvent.click(getByText(/既定に戻す/));
    const s = state(getByTestId('plan'));
    expect(s.o).toBeNull();
    expect(s.taxi).toBe(200);
    expect(field(container, 'climbCasKt').value).toBe('');
  });
});
