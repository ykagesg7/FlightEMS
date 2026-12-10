import WaypointForm, {
  checkDMSCoord,
  DMS_INVALID_ERROR_MESSAGE,
  DMS_RANGE_ERROR_MESSAGE,
} from '@/pages/planning/components/flight/WaypointForm';
import type { FlightPlan, Waypoint } from '@/types/index';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const emptyPlan: FlightPlan = {
  waypoints: [],
  speed: 120,
  altitude: 8000,
  departureTime: '09:00',
  groundTempC: 20,
  groundElevationFt: 100,
  totalDistance: 0,
  ete: '0:00',
  eta: '09:00',
  tas: 120,
  mach: 0.2,
  routeSegments: [],
};

describe('checkDMSCoord（DMS の分・秒チェック）', () => {
  it('分が 60 なら range', () => {
    expect(checkDMSCoord('N356000', true)).toBe('range');
    expect(checkDMSCoord('E1396000', false)).toBe('range');
  });

  it('秒が 60 なら range', () => {
    expect(checkDMSCoord('N350060', true)).toBe('range');
    expect(checkDMSCoord('E1390060', false)).toBe('range');
  });

  it('秒が 59 なら ok（ddmmss の秒は2桁の整数なので、59.99 は入力できず、60未満の最大は 59）', () => {
    expect(checkDMSCoord('N350059', true)).toBe('ok');
    expect(checkDMSCoord('E1390059', false)).toBe('ok');
  });

  it('分が 59、秒が 59 なら ok', () => {
    expect(checkDMSCoord('N355959', true)).toBe('ok');
    expect(checkDMSCoord('E1395959', false)).toBe('ok');
  });

  it('方位記号が末尾にあっても判定する', () => {
    expect(checkDMSCoord('356000N', true)).toBe('range');
    expect(checkDMSCoord('355959N', true)).toBe('ok');
  });

  it('桁数が合わないものは format', () => {
    expect(checkDMSCoord('', true)).toBe('format');
    expect(checkDMSCoord('N3560', true)).toBe('format');
    expect(checkDMSCoord('N35.0059', true)).toBe('format');
  });
});

function renderForm() {
  const onAdd = vi.fn<(waypoint: Waypoint) => void>();
  const { container } = render(<WaypointForm flightPlan={emptyPlan} onAdd={onAdd} />);
  // 文字入力の並び：表示名、緯度（DMS）、経度（DMS）、連続DMS入力
  const textInputs = container.querySelectorAll<HTMLInputElement>('input[type="text"]');
  return { onAdd, latInput: textInputs[1], lonInput: textInputs[2] };
}

describe('WaypointForm DMS 入力の分・秒チェック', () => {
  it('分が 60 のとき、画面を落とさず入力エラーを出し、追加しない', () => {
    const { onAdd, latInput, lonInput } = renderForm();
    fireEvent.change(latInput, { target: { value: 'N356000' } });
    fireEvent.change(lonInput, { target: { value: 'E1394500' } });
    expect(() => fireEvent.click(screen.getByRole('button', { name: '座標から追加' }))).not.toThrow();
    expect(screen.getByText(DMS_RANGE_ERROR_MESSAGE)).toBeInTheDocument();
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('秒が 60 のとき、画面を落とさず入力エラーを出し、追加しない', () => {
    const { onAdd, latInput, lonInput } = renderForm();
    fireEvent.change(latInput, { target: { value: 'N354336' } });
    fireEvent.change(lonInput, { target: { value: 'E1390060' } });
    expect(() => fireEvent.click(screen.getByRole('button', { name: '座標から追加' }))).not.toThrow();
    expect(screen.getByText(DMS_RANGE_ERROR_MESSAGE)).toBeInTheDocument();
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('方位記号が前後両方にある入力でも、dmsToDecimal の例外を外へ漏らさず入力エラーにする', () => {
    const { onAdd, latInput, lonInput } = renderForm();
    fireEvent.change(latInput, { target: { value: 'N354336N' } });
    fireEvent.change(lonInput, { target: { value: 'E1394500' } });
    expect(() => fireEvent.click(screen.getByRole('button', { name: '座標から追加' }))).not.toThrow();
    expect(screen.getByText(DMS_INVALID_ERROR_MESSAGE)).toBeInTheDocument();
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('分・秒が 59 の正しい値なら追加する', () => {
    const { onAdd, latInput, lonInput } = renderForm();
    fireEvent.change(latInput, { target: { value: 'N355959' } });
    fireEvent.change(lonInput, { target: { value: 'E1395959' } });
    fireEvent.click(screen.getByRole('button', { name: '座標から追加' }));
    expect(screen.queryByText(DMS_RANGE_ERROR_MESSAGE)).not.toBeInTheDocument();
    expect(onAdd).toHaveBeenCalledTimes(1);
    const added = onAdd.mock.calls[0][0];
    expect(added.latitude).toBeCloseTo(35 + 59 / 60 + 59 / 3600, 6);
    expect(added.longitude).toBeCloseTo(139 + 59 / 60 + 59 / 3600, 6);
  });

  it('書式が違うときは、これまでの書式エラーを出す', () => {
    const { onAdd, latInput, lonInput } = renderForm();
    fireEvent.change(latInput, { target: { value: 'abc' } });
    fireEvent.change(lonInput, { target: { value: 'E1394500' } });
    fireEvent.click(screen.getByRole('button', { name: '座標から追加' }));
    expect(screen.getByText('有効な緯度を入力してください（例: N354336）')).toBeInTheDocument();
    expect(onAdd).not.toHaveBeenCalled();
  });
});
