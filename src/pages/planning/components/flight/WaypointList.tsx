import { ChevronDown, ChevronUp, Copy, MapPin } from 'lucide-react';
import React, { useReducer, useState } from 'react';
import { FlightPlan, Waypoint } from '../../../../types/index';
import { decimalToDMS, dmsToDecimal, formatDMS } from '../../../../utils';
import { formatWaypointDegreeCoords, formatWaypointsGeoJsonCoordinates } from '../../../../utils/waypointCoords';
import { formatBearing, formatDistance } from '../../../../utils/format';
import { calculateOffsetPoint as offsetCalculateOffsetPoint } from '../../../../utils/offset';
import type { PlanningPanelLayout } from '../../planningPanelLayout';

interface WaypointListProps {
  layout?: PlanningPanelLayout;
  flightPlan: FlightPlan;
  setFlightPlan: React.Dispatch<React.SetStateAction<FlightPlan>>;
}

/**
 * Waypoint List コンポーネント
 * ウェイポイントのリスト表示と操作（移動、削除、各種編集モード）を行う
 */
const WaypointList: React.FC<WaypointListProps> = ({ layout = 'full', flightPlan, setFlightPlan }) => {
  const isSplitLayout = layout === 'split';
  interface EditingState {
    index: number | null;
    mode: 'name' | 'id' | 'position' | null;
    waypoint: Waypoint | null;
    bearing: string;
    distance: string;
    dmsLatitude: string;
    dmsLongitude: string;
    editingWaypointIndex: number | null;
    editingWaypointName: string;
  }

  const initialEditingState: EditingState = {
    index: null,
    mode: null,
    waypoint: null,
    bearing: '',
    distance: '',
    dmsLatitude: '',
    dmsLongitude: '',
    editingWaypointIndex: null,
    editingWaypointName: '',
  };

  type EditingAction =
    | { type: 'START_EDIT'; index: number; mode: 'name' | 'id' | 'position'; waypoint: Waypoint }
    | { type: 'CANCEL_EDIT' }
    | { type: 'UPDATE_FIELD'; field: 'bearing' | 'distance' | 'dmsLatitude' | 'dmsLongitude' | 'name' | 'editingWaypointName'; value: string };

  function editingReducer(state: EditingState, action: EditingAction): EditingState {
    switch (action.type) {
      case 'START_EDIT':
        return {
          index: action.index,
          mode: action.mode,
          waypoint: { ...action.waypoint },
          bearing: action.mode === 'id' && action.waypoint.metadata?.bearing !== undefined ? action.waypoint.metadata.bearing.toString() : '',
          distance: action.mode === 'id' && action.waypoint.metadata?.distance !== undefined ? action.waypoint.metadata.distance.toString() : '',
          dmsLatitude: action.mode === 'position'
            ? decimalToDMS(action.waypoint.latitude, action.waypoint.longitude).latDMS
            : '',
          dmsLongitude: action.mode === 'position'
            ? decimalToDMS(action.waypoint.latitude, action.waypoint.longitude).lonDMS
            : '',
          editingWaypointIndex: action.index,
          editingWaypointName: action.waypoint.name || '',
        };
      case 'CANCEL_EDIT':
        return initialEditingState;
      case 'UPDATE_FIELD':
        return { ...state, [action.field]: action.value };
      default:
        return state;
    }
  }

  const [editingState, dispatch] = useReducer(editingReducer, initialEditingState);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [bulkCopied, setBulkCopied] = useState(false);

  const handleCopyDegreeCoords = async (index: number, waypoint: Waypoint) => {
    const text = formatWaypointDegreeCoords(waypoint);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      window.setTimeout(() => setCopiedIndex((current) => (current === index ? null : current)), 2000);
    } catch {
      /* clipboard unavailable */
    }
  };

  const handleCopyAllDegreeCoords = async () => {
    if (flightPlan.waypoints.length === 0) return;
    const text = formatWaypointsGeoJsonCoordinates(flightPlan.waypoints);
    try {
      await navigator.clipboard.writeText(text);
      setBulkCopied(true);
      window.setTimeout(() => setBulkCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  };

  const { index: editingIndex, mode: editingMode, waypoint: editingWaypoint, bearing: editingBearing, distance: editingDistance, dmsLatitude, dmsLongitude, editingWaypointIndex, editingWaypointName } = editingState;

  // ウェイポイントを上に移動するハンドラー
  const handleMoveWaypointUp = (index: number) => {
    if (index > 0) {
      const updatedWaypoints = [...flightPlan.waypoints];
      const temp = updatedWaypoints[index];
      updatedWaypoints[index] = updatedWaypoints[index - 1];
      updatedWaypoints[index - 1] = temp;
      setFlightPlan({ ...flightPlan, waypoints: updatedWaypoints });
    }
  };

  // ウェイポイントを下に移動するハンドラー
  const handleMoveWaypointDown = (index: number) => {
    if (index < flightPlan.waypoints.length - 1) {
      const updatedWaypoints = [...flightPlan.waypoints];
      const temp = updatedWaypoints[index];
      updatedWaypoints[index] = updatedWaypoints[index + 1];
      updatedWaypoints[index + 1] = temp;
      setFlightPlan({ ...flightPlan, waypoints: updatedWaypoints });
    }
  };

  // ウェイポイントを削除するハンドラー
  const handleRemoveWaypoint = (index: number) => {
    const updatedWaypoints = flightPlan.waypoints.filter((_: Waypoint, i: number) => i !== index);
    setFlightPlan({ ...flightPlan, waypoints: updatedWaypoints });
  };

  // 編集開始ハンドラー
  const handleStartEdit = (index: number, mode: 'name' | 'id' | 'position') => {
    const wp = flightPlan.waypoints[index];
    dispatch({ type: 'START_EDIT', index, mode, waypoint: wp });
  };

  // 編集キャンセルハンドラー
  const handleCancelEdit = () => {
    dispatch({ type: 'CANCEL_EDIT' });
  };

  // 名前編集ハンドラー
  const handleWaypointNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    dispatch({ type: 'UPDATE_FIELD', field: 'editingWaypointName', value: e.target.value });
  };

  // 磁方位編集ハンドラー
  const handleBearingChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    dispatch({ type: 'UPDATE_FIELD', field: 'bearing', value: e.target.value });
  };

  // 距離編集ハンドラー
  const handleDistanceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    dispatch({ type: 'UPDATE_FIELD', field: 'distance', value: e.target.value });
  };

  // DMS緯度編集ハンドラー
  const handleDmsLatitudeChange = (value: string) => {
    dispatch({ type: 'UPDATE_FIELD', field: 'dmsLatitude', value });
  };

  // DMS経度編集ハンドラー
  const handleDmsLongitudeChange = (value: string) => {
    dispatch({ type: 'UPDATE_FIELD', field: 'dmsLongitude', value });
  };

  // 編集保存ハンドラー
  const handleSaveEdit = () => {
    if (editingIndex === null || !editingWaypoint) return;

    let updatedWaypoint: Waypoint = { ...editingWaypoint };

    if (editingMode === 'id') {
      // ID編集モードの保存処理：オフセット値のみを更新
      if (editingBearing && editingDistance && editingWaypoint.metadata) { // metadataの存在をチェック
        const bearingNum = parseFloat(editingBearing);
        const distanceNum = parseFloat(editingDistance);

        if (isNaN(bearingNum) || isNaN(distanceNum)) {
          console.error('[ERROR] 無効な数値入力', { bearing: editingBearing, distance: editingDistance });
          return;
        }

        const offset = offsetCalculateOffsetPoint(
          editingWaypoint.metadata.baseLatitude, // 元のNAVAIDの緯度を使用
          editingWaypoint.metadata.baseLongitude, // 元のNAVAIDの経度を使用
          bearingNum,
          distanceNum
        );

        if (offset) {
          const formattedBearing = formatBearing(bearingNum);
          const formattedDistance = formatDistance(distanceNum);
          updatedWaypoint = {
            ...updatedWaypoint,
            coordinates: [offset.lon, offset.lat],
            latitude: offset.lat,
            longitude: offset.lon,
            metadata: {
              ...editingWaypoint.metadata, // 既存のmetadataを保持
              bearing: bearingNum,
              distance: distanceNum,
            }
          };
          // IDと名前を更新 (formattedBearingを使用)
          updatedWaypoint.id = `${updatedWaypoint.metadata!.baseNavaid}_${formattedBearing}/${formattedDistance}`;
          updatedWaypoint.name = `${updatedWaypoint.name?.split(' ')[0]} (${formattedBearing}/${formattedDistance})`; // 名前の存在をチェック
        }
      }
    } else if (editingMode === 'position') {
      // 位置編集モードの保存処理
      const latDecimal = dmsToDecimal(dmsLatitude || '', true);
      const lonDecimal = dmsToDecimal(dmsLongitude || '', false);
      if (latDecimal !== null && lonDecimal !== null) {
        updatedWaypoint = {
          ...updatedWaypoint,
          coordinates: [lonDecimal, latDecimal],
          latitude: latDecimal,
          longitude: lonDecimal,
        };
      }
    } else if (editingMode === 'name') {
      // 名前編集モードの保存処理
      updatedWaypoint.name = editingWaypointName;
    }

    // ウェイポイントを更新
    const updatedWaypoints = [...flightPlan.waypoints];
    updatedWaypoints[editingIndex] = updatedWaypoint;
    setFlightPlan({ ...flightPlan, waypoints: updatedWaypoints });

    // 編集状態をリセット
    handleCancelEdit();
  };

  return (
    <div
      className={
        isSplitLayout
          ? 'rounded-lg p-0 bg-transparent border-0 text-white min-w-0'
          : 'shadow-sm rounded-lg p-6 bg-whiskyPapa-black-dark border border-whiskyPapa-yellow/20 text-white min-w-0'
      }
    >
      {!isSplitLayout && (
        <legend className="text-lg font-semibold mb-4 text-gray-50">Waypoint List</legend>
      )}
      {flightPlan.waypoints.length > 0 ? (
        <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCopyAllDegreeCoords}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-whiskyPapa-yellow/30 px-3 py-1 text-xs text-whiskyPapa-yellow hover:bg-whiskyPapa-yellow/10"
            aria-label="ウェイポイント座標を GeoJSON 形式で一括コピー"
            title="[lon, lat] 配列を GeoJSON 座標形式でコピー"
          >
            <Copy className="h-3.5 w-3.5" />
            {bulkCopied ? '一括コピー済' : '座標一括コピー'}
          </button>
        </div>
      ) : null}
      <ul className="min-w-0">
        {flightPlan.waypoints.map((waypoint: Waypoint, index: number) => (
          <li key={index} className="mb-4 p-3 sm:p-4 border rounded-lg border-gray-700 bg-gray-700 min-w-0">
            <div className="flex flex-wrap sm:flex-nowrap justify-between items-start gap-2 min-w-0">
              <div className="flex items-center space-x-2 min-w-0 flex-1 order-1 max-sm:min-w-0">
                <MapPin className="w-4 h-4 shrink-0 text-blue-500" />
                {/* ウェイポイント名 (1行目) */}
                {editingWaypointIndex === index ? (
                  <input
                    type="text"
                    value={editingWaypointName}
                    onChange={handleWaypointNameChange}
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" &&
                        !e.nativeEvent.isComposing &&
                        e.keyCode !== 229
                      ) {
                        const updatedWaypoints = [...flightPlan.waypoints];
                        updatedWaypoints[index].name = editingWaypointName;
                        setFlightPlan({ ...flightPlan, waypoints: updatedWaypoints });
                        dispatch({ type: 'CANCEL_EDIT' });
                      }
                    }}
                    autoFocus
                    className="mt-1 block min-w-0 w-full max-w-full flex-1 rounded-md border-gray-700 shadow-sm bg-gray-800 text-gray-50"
                  />
                ) : (
                  <button
                    onClick={() => handleStartEdit(index, 'name')}
                    className="text-left hover:underline font-semibold text-gray-50 truncate min-w-0 max-w-full"
                  >
                    {waypoint.name}
                  </button>
                )}
              </div>

              {/* 編集モードの場合、保存とキャンセルボタンを表示 */}
              {editingMode !== null && editingIndex === index && (
                <div
                  data-testid={`waypoint-edit-actions-${index}`}
                  className="flex shrink-0 gap-2 order-3 max-sm:basis-full max-sm:justify-end sm:order-2"
                >
                  <button onClick={handleSaveEdit} className="shrink-0 px-3 py-1 bg-green-500 text-white rounded hover:bg-green-600">保存</button>
                  <button onClick={handleCancelEdit} className="shrink-0 px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600">キャンセル</button>
                </div>
              )}

              {/* ウェイポイントの移動と削除ボタン（狭い幅では名前行の右端に並べ、折り返しで保存行と分離） */}
              <div className="flex items-center space-x-1 shrink-0 order-2 sm:order-3">
                <button onClick={() => handleMoveWaypointUp(index)} className="p-1 rounded-full hover:bg-gray-700 text-gray-50" aria-label="Move Waypoint Up"><ChevronUp className="w-4 h-4" /></button>
                <button onClick={() => handleMoveWaypointDown(index)} className="p-1 rounded-full hover:bg-gray-700 text-gray-50" aria-label="Move Waypoint Down"><ChevronDown className="w-4 h-4" /></button>
                <button onClick={() => handleRemoveWaypoint(index)} className="p-1 rounded-full hover:bg-red-700 text-red-500" aria-label="Remove Waypoint">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4"><path fillRule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25Zm-4.5 5.25a.75.75 0 0 0-1.06 1.06L10.94 12l-4.5 4.5a.75.75 0 1 0 1.06 1.06L12 13.06l4.5 4.5a.75.75 0 1 0 1.06-1.06L13.06 12l4.5-4.5a.75.75 0 0 0-1.06-1.06L12 10.94 7.5 6.44Z" clipRule="evenodd" /></svg>
                </button>
              </div>
            </div>

            {/* 詳細情報の表示 (ID, 位置) */}
            <div className="text-sm text-gray-400 mt-1 min-w-0 break-all">
              {/* ID (2行目) - 編集モード */}
              {editingMode === 'id' && editingIndex === index ? (
                <div className="space-y-2">
                  {/* 磁方位と距離の入力(オフセットWaypointのみ) - 常に表示 */}
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-400">磁方位(°)</label>
                      <input
                        type="number"
                        value={editingBearing}
                        onChange={handleBearingChange}
                        placeholder="0 - 360"
                        className="mt-1 block w-full rounded-md border-gray-700 shadow-sm bg-gray-800 text-gray-50"
                        min="0"
                        max="360"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-400">距離(nm)</label>
                      <input
                        type="number"
                        value={editingDistance}
                        onChange={handleDistanceChange}
                        placeholder="例: 10"
                        className="mt-1 block w-full rounded-md border-gray-700 shadow-sm bg-gray-800 text-gray-50"
                        min="0"
                      />
                    </div>
                  </>
                </div>
              ) : (
                // ID (2行目) - 通常表示
                <div onClick={() => handleStartEdit(index, 'id')} className="cursor-pointer hover:underline text-gray-400">
                  <span className="text-sm text-gray-400">ID: {waypoint.id}</span>
                </div>
              )}

              {/* 位置情報 (3行目) - 編集モード */}
              {editingMode === 'position' && editingIndex === index ? (
                <div className="space-y-2">
                  <div>
                    <label className="block text-sm font-medium text-gray-400">
                      緯度 (ddmmss形式、例: N334005)
                    </label>
                    <input
                      type="text"
                      value={dmsLatitude || ''}
                      onChange={(e) => handleDmsLatitudeChange(e.target.value)}
                      className="mt-1 block w-full rounded-md border-gray-600 shadow-sm bg-gray-700 text-gray-50 focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-400">
                      経度 (dddmmss形式、例: E1234005)
                    </label>
                    <input
                      type="text"
                      value={dmsLongitude || ''}
                      onChange={(e) => handleDmsLongitudeChange(e.target.value)}
                      className="mt-1 block w-full rounded-md border-gray-600 shadow-sm bg-gray-700 text-gray-50 focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
                    />
                  </div>
                </div>
              ) : (
                // 位置情報 (表示) - DMS部分のみクリック可能、DD部分は非編集
                <div className="mt-2 text-gray-400">
                  <div onClick={() => handleStartEdit(index, 'position')} className="cursor-pointer hover:underline inline-block">
                    {formatDMS(waypoint.latitude, waypoint.longitude)}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span>
                      位置(Degree): {formatWaypointDegreeCoords(waypoint)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyDegreeCoords(index, waypoint)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded border border-gray-600 px-2 py-0.5 text-xs text-gray-300 hover:border-whiskyPapa-yellow/40 hover:text-whiskyPapa-yellow"
                      aria-label={`度数座標 ${formatWaypointDegreeCoords(waypoint)} をコピー`}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedIndex === index ? 'コピー済' : 'コピー'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default WaypointList;
