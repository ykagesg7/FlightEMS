/** GSI 標高 PNG の無効画素 (128, 0, 0) — 仕様上 NA */
export function isGsiDemNoDataRgb(r: number, g: number, b: number): boolean {
  return r === 128 && g === 0 && b === 0;
}

/** dem_png / dem5a_png の RGB を標高（m）に変換（地理院 dem_png 仕様） */
export function gsiDemRgbToElevationM(r: number, g: number, b: number): number {
  if (isGsiDemNoDataRgb(r, g, b)) return 0;
  let encoded = r * 65_536 + g * 256 + b;
  if (encoded > 8_388_608) encoded -= 16_777_216;
  return encoded * 0.01;
}

const METERS_TO_FEET = 3.280839895;

export function gsiDemRgbToElevationFt(r: number, g: number, b: number): number {
  return gsiDemRgbToElevationM(r, g, b) * METERS_TO_FEET;
}

export function elevationMetersAtDemPixel(
  data: Uint8ClampedArray,
  width: number,
  pixelX: number,
  pixelY: number,
): number {
  const px = Math.min(width - 1, Math.max(0, pixelX));
  const py = Math.min(width - 1, Math.max(0, pixelY));
  const addr = (px + py * width) * 4;
  return gsiDemRgbToElevationM(data[addr]!, data[addr + 1]!, data[addr + 2]!);
}

/** ImageData がすべて無効画素なら海上など — 子 refinement 不要 */
export function imageDataIsAllGsiDemNoData(data: Uint8ClampedArray, width: number, height: number): boolean {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const addr = (x + y * width) * 4;
      if (!isGsiDemNoDataRgb(data[addr]!, data[addr + 1]!, data[addr + 2]!)) {
        return false;
      }
    }
  }
  return true;
}
