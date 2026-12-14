import React from 'react';
import { describeAircraftPerformance } from '../../../../data/aircraftPresets';
import type {
  AircraftPerformanceOverrides,
  AircraftPreset,
  DescentMode,
  FlightPlan,
} from '../../../../types/index';

interface AircraftPerformancePanelProps {
  flightPlan: FlightPlan;
  setFlightPlan: React.Dispatch<React.SetStateAction<FlightPlan>>;
  preset?: AircraftPreset;
}

type FieldKey = keyof AircraftPerformanceOverrides;

type Field = {
  key: FieldKey;
  label: string;
  unit: string;
  step?: number;
  hint?: string;
};

const CLIMB_FIELDS: Field[] = [
  { key: 'climbCasKt', label: '上昇 CAS', unit: 'kt' },
  { key: 'climbMach', label: 'クロスオーバー', unit: 'M', step: 0.01 },
  { key: 'climbRateFpm', label: '上昇率', unit: 'fpm', step: 100 },
  { key: 'climbFuelFlowLbPerHr', label: '上昇 FF', unit: 'lb/hr', step: 100 },
];

const DESCENT_FIELDS: Field[] = [
  { key: 'descentCasKt', label: '降下 CAS', unit: 'kt' },
  { key: 'descentRateFpm', label: '標準降下率', unit: 'fpm', step: 100 },
  { key: 'descentIdleRateFpm', label: 'アイドル降下率', unit: 'fpm', step: 100 },
  { key: 'descentFuelFlowLbPerHr', label: '降下 FF', unit: 'lb/hr', step: 100 },
];

const LIMIT_FIELDS: Field[] = [
  { key: 'cruiseFuelFlowLbPerHr', label: '巡航 FF', unit: 'lb/hr', step: 100 },
  { key: 'serviceCeilingFt', label: '実用上昇限度', unit: 'ft', step: 1000 },
  { key: 'maxFuelLb', label: '最大搭載燃料', unit: 'lb', step: 100 },
];

const inputClass =
  'w-full min-h-[44px] rounded border border-whiskyPapa-yellow/30 bg-whiskyPapa-black-dark px-2 py-2 text-right text-sm text-white focus:outline-none focus:ring-2 focus:ring-whiskyPapa-yellow';

/** 数字（小数 1 つまで）として打てる途中の文字列か。"0." や ".5" のように、確定前の形も通す */
const PARTIAL_DECIMAL = /^\d*\.?\d*$/;

/**
 * 性能値の入力欄。打っている途中の文字列を下書きとして持ち、有効な数になったときだけ保存する。
 * 0 や "0." のような途中の形では保存せず（打ち切らない）、空にしたときは上書きを消す。
 * フォーカスが外れたら下書きを捨て、保存されている値（なければ空＋既定値の薄字）を見せる。
 * allowZero: 0 を有効な値として保存してよいか（燃料は可、速度・率は不可）。
 */
function NumberField({
  id,
  value,
  placeholder,
  allowZero = false,
  onCommit,
}: {
  id: string;
  value: number | undefined;
  placeholder: string;
  allowZero?: boolean;
  onCommit: (value: number | undefined) => void;
}) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const shown = draft ?? (value != null ? String(value) : '');
  return (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      value={shown}
      placeholder={placeholder}
      onChange={(event) => {
        const raw = event.target.value.trim();
        if (!PARTIAL_DECIMAL.test(raw)) return;
        setDraft(raw);
        if (raw === '') {
          onCommit(undefined);
          return;
        }
        const parsed = Number(raw);
        if (!Number.isFinite(parsed)) return;
        if (parsed > 0 || (allowZero && parsed === 0 && /\d/.test(raw))) onCommit(parsed);
      }}
      onBlur={() => setDraft(null)}
      className={inputClass}
    />
  );
}

type FuelKey = 'taxiFuelLb' | 'reserveFuelLb' | 'alternateFuelLb';

const FUEL_FIELDS: Array<{ key: FuelKey; label: string }> = [
  { key: 'taxiFuelLb', label: 'タキシー燃料' },
  { key: 'reserveFuelLb', label: '予備燃料' },
  { key: 'alternateFuelLb', label: '代替燃料' },
];

/** 機体プリセットの燃料の既定値（計画の燃料欄が空のときに使われる値） */
function presetFuelDefault(preset: AircraftPreset | undefined, key: FuelKey): number | undefined {
  return preset?.[key];
}

export function AircraftPerformancePanel({
  flightPlan,
  setFlightPlan,
  preset,
}: AircraftPerformancePanelProps) {
  const descentMode: DescentMode = flightPlan.descentMode ?? 'standard';
  const defaults = React.useMemo(
    () => describeAircraftPerformance(preset, descentMode),
    [preset, descentMode],
  );
  const overrides = flightPlan.performanceOverrides;

  const handleChange = React.useCallback(
    (key: FieldKey, value: number | undefined) => {
      setFlightPlan((prev) => {
        const next: AircraftPerformanceOverrides = { ...prev.performanceOverrides };
        if (value == null) {
          delete next[key];
        } else {
          next[key] = value;
        }
        return {
          ...prev,
          performanceOverrides: Object.keys(next).length > 0 ? next : undefined,
        };
      });
    },
    [setFlightPlan],
  );

  /** 燃料は計画の欄（taxiFuelLb など）へ直接入れる。空にしたときは機体既定の値に戻す */
  const handleFuelChange = React.useCallback(
    (key: FuelKey, value: number | undefined) => {
      setFlightPlan((prev) => ({ ...prev, [key]: value ?? presetFuelDefault(preset, key) }));
    },
    [setFlightPlan, preset],
  );

  const handleDescentMode = React.useCallback(
    (mode: DescentMode) => {
      setFlightPlan((prev) => ({ ...prev, descentMode: mode }));
    },
    [setFlightPlan],
  );

  const handleReset = React.useCallback(() => {
    setFlightPlan((prev) => ({
      ...prev,
      performanceOverrides: undefined,
      descentMode: 'standard',
      taxiFuelLb: presetFuelDefault(preset, 'taxiFuelLb') ?? prev.taxiFuelLb,
      reserveFuelLb: presetFuelDefault(preset, 'reserveFuelLb') ?? prev.reserveFuelLb,
      alternateFuelLb: presetFuelDefault(preset, 'alternateFuelLb'),
    }));
  }, [setFlightPlan, preset]);

  const fuelChangedCount = FUEL_FIELDS.filter(
    ({ key }) => flightPlan[key] != null && flightPlan[key] !== presetFuelDefault(preset, key),
  ).length;
  const overrideCount = (overrides ? Object.keys(overrides).length : 0) + fuelChangedCount;

  const renderField = (field: Field) => (
    <div key={field.key}>
      <label
        htmlFor={`perf-${field.key}`}
        className="mb-1 block text-gray-300 sm:text-xs"
      >
        {field.label} ({field.unit})
      </label>
      <NumberField
        id={`perf-${field.key}`}
        value={overrides?.[field.key]}
        placeholder={defaults[field.key] ? String(defaults[field.key]) : '--'}
        onCommit={(value) => handleChange(field.key, value)}
      />
    </div>
  );

  if (!preset) {
    return (
      <p className="text-gray-400 sm:text-xs">
        機体プリセットを選ぶと上昇・降下の性能値を編集できます。
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="max-w-prose leading-relaxed text-gray-400">
          プリセットは教育用モックです。空欄はプリセット既定（薄字）を使います。値を入れると
          この計画だけ上書きされ（機体の既定値は書き換えません）、保存・読み込みにも引き継がれます。
        </p>
        <button
          type="button"
          onClick={handleReset}
          disabled={overrideCount === 0 && descentMode === 'standard'}
          className="min-h-[44px] rounded border border-whiskyPapa-yellow/30 px-3 py-2 text-xs text-white hover:bg-whiskyPapa-yellow/10 disabled:cursor-not-allowed disabled:opacity-40"
        >
          既定に戻す{overrideCount > 0 ? `（${overrideCount}）` : ''}
        </button>
      </div>

      <fieldset>
        <legend className="mb-1 text-xs font-medium text-whiskyPapa-yellow">上昇</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{CLIMB_FIELDS.map(renderField)}</div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-xs font-medium text-whiskyPapa-yellow">降下</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DESCENT_FIELDS.map(renderField)}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-gray-300 sm:text-xs">計算に使う降下率</span>
          {(['standard', 'idle'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={descentMode === mode}
              onClick={() => handleDescentMode(mode)}
              className={`min-h-[44px] rounded border px-3 py-1.5 text-xs ${
                descentMode === mode
                  ? 'border-whiskyPapa-yellow/60 text-whiskyPapa-yellow'
                  : 'border-whiskyPapa-yellow/20 text-gray-300'
              }`}
            >
              {mode === 'standard' ? '標準' : 'アイドル'}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-xs font-medium text-whiskyPapa-yellow">巡航・限界</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{LIMIT_FIELDS.map(renderField)}</div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-xs font-medium text-whiskyPapa-yellow">燃料（タキシー・予備・代替）</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {FUEL_FIELDS.map(({ key, label }) => {
            const fallback = presetFuelDefault(preset, key);
            return (
              <div key={key}>
                <label htmlFor={`perf-${key}`} className="mb-1 block text-gray-300 sm:text-xs">
                  {label} (lb)
                </label>
                <NumberField
                  id={`perf-${key}`}
                  value={flightPlan[key] ?? fallback}
                  placeholder={fallback != null ? String(fallback) : '--'}
                  allowZero
                  onCommit={(value) => handleFuelChange(key, value)}
                />
              </div>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

export default AircraftPerformancePanel;
