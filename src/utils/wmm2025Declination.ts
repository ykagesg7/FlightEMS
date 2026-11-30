/**
 * NOAA World Magnetic Model 2025 (WMM2025) — declination only, no runtime deps.
 * Coefficients: public-domain WMM2025.COF (see wmm2025Coefficients.generated.ts).
 * Algorithm aligned with NOAA reference software (pywmm / WMM Technical Report).
 */
import { WMM2025_C, WMM2025_CD, WMM2025_EPOCH, WMM2025_MAX_ORD } from './data/wmm2025Coefficients.generated';

const MAX_ORD = WMM2025_MAX_ORD;
const A_KM = 6378.137;
const B_KM = 6356.7523142;
const RE_KM = 6371.2;
const A2 = A_KM * A_KM;
const B2 = B_KM * B_KM;
const C2 = A2 - B2;
const A4 = A2 * A2;
const B4 = B2 * B2;
const C4 = A4 - B4;

type Matrix13 = number[][];

let initialized = false;
let cNorm: Matrix13;
let cdNorm: Matrix13;
const kMat: Matrix13 = Array.from({ length: 13 }, () => Array(13).fill(0));
const fn = new Float64Array(13);
const fm = new Float64Array(13);

function cloneMatrix(src: readonly number[][]): Matrix13 {
  return src.map((row) => row.slice());
}

function initWmm(): void {
  if (initialized) {
    return;
  }
  cNorm = cloneMatrix(WMM2025_C);
  cdNorm = cloneMatrix(WMM2025_CD);
  const snorm = new Float64Array(169);
  snorm[0] = 1;
  let n = 1;
  while (n <= MAX_ORD) {
    snorm[n] = (snorm[n - 1] * (2 * n - 1)) / n;
    let j = 2;
    let m = 0;
    const step = 1;
    let remaining = (n - m + step) / step;
    while (remaining > 0) {
      kMat[m][n] = ((n - 1) ** 2 - m ** 2) / ((2 * n - 1) * (2 * n - 3));
      if (m > 0) {
        const flnmj = ((n - m + 1) * j) / (n + m);
        const idx = n + m * 13;
        const idxPrev = n + (m - 1) * 13;
        snorm[idx] = snorm[idxPrev] * Math.sqrt(flnmj);
        j = 1;
        cNorm[n][m - 1] = snorm[idx] * cNorm[n][m - 1];
        cdNorm[n][m - 1] = snorm[idx] * cdNorm[n][m - 1];
      }
      const idx = n + m * 13;
      cNorm[m][n] = snorm[idx] * cNorm[m][n];
      cdNorm[m][n] = snorm[idx] * cdNorm[m][n];
      remaining -= 1;
      m += step;
    }
    fn[n] = n + 1;
    fm[n] = n;
    n += 1;
  }
  kMat[1][1] = 0;
  initialized = true;
}

/** WMM declination in degrees; **east positive** (NOAA convention). */
export function wmm2025DeclinationEastDeg(
  latDeg: number,
  lonDeg: number,
  decimalYear = WMM2025_EPOCH,
  altitudeKm = 0,
): number {
  initWmm();
  const dtr = Math.PI / 180;
  const rlon = lonDeg * dtr;
  const rlat = latDeg * dtr;
  const srlon = Math.sin(rlon);
  const srlat = Math.sin(rlat);
  const crlon = Math.cos(rlon);
  const crlat = Math.cos(rlat);
  const srlat2 = srlat * srlat;
  const crlat2 = crlat * crlat;

  const sp = new Float64Array(13);
  const cp = new Float64Array(13);
  const dp: Matrix13 = Array.from({ length: 13 }, () => Array(13).fill(0));
  const pp = new Float64Array(13);
  const tc: Matrix13 = Array.from({ length: 13 }, () => Array(13).fill(0));
  const pSnorm = new Float64Array(169);

  sp[1] = srlon;
  cp[1] = crlon;
  cp[0] = 1;
  sp[0] = 0;
  dp[0][0] = 0;
  pp[0] = 1;
  pSnorm[0] = 1;

  const q = Math.sqrt(A2 - C2 * srlat2);
  const q1 = altitudeKm * q;
  const q2 = ((q1 + A2) / (q1 + B2)) ** 2;
  const ct = srlat / Math.sqrt(q2 * crlat2 + srlat2);
  const st = Math.sqrt(Math.max(0, 1 - ct * ct));
  const r2 = altitudeKm ** 2 + 2 * q1 + (A4 - C4 * srlat2) / (q * q);
  const r = Math.sqrt(r2);
  const d = Math.sqrt(A2 * crlat2 + B2 * srlat2);
  const ca = (altitudeKm + d) / r;
  const sa = (C2 * crlat * srlat) / (r * d);

  for (let m = 2; m <= MAX_ORD; m += 1) {
    sp[m] = sp[1] * cp[m - 1] + cp[1] * sp[m - 1];
    cp[m] = cp[1] * cp[m - 1] - sp[1] * sp[m - 1];
  }

  const aor = RE_KM / r;
  let ar = aor * aor;
  let br = 0;
  let bt = 0;
  let bp = 0;
  let bpp = 0;
  const dt = decimalYear - WMM2025_EPOCH;

  for (let n = 1; n <= MAX_ORD; n += 1) {
    ar *= aor;
    let m = 0;
    const step = 1;
    let remaining = (n - m + step) / step;
    while (remaining > 0) {
      const idx = n + m * 13;
      if (n === m) {
        pSnorm[idx] = st * pSnorm[n - 1 + (m - 1) * 13];
        dp[m][n] = st * dp[m - 1][n - 1] + ct * pSnorm[n - 1 + (m - 1) * 13];
      }
      if (n === 1 && m === 0) {
        pSnorm[idx] = ct * pSnorm[n - 1 + m * 13];
        dp[m][n] = ct * dp[m][n - 1] - st * pSnorm[n - 1 + m * 13];
      }
      if (n > 1 && n !== m) {
        if (m > n - 2) {
          pSnorm[n - 2 + m * 13] = 0;
          dp[m][n - 2] = 0;
        }
        pSnorm[idx] = ct * pSnorm[n - 1 + m * 13] - kMat[m][n] * pSnorm[n - 2 + m * 13];
        dp[m][n] = ct * dp[m][n - 1] - st * pSnorm[n - 1 + m * 13] - kMat[m][n] * dp[m][n - 2];
      }

      tc[m][n] = cNorm[m][n] + dt * cdNorm[m][n];
      if (m !== 0) {
        tc[n][m - 1] = cNorm[n][m - 1] + dt * cdNorm[n][m - 1];
      }

      const par = ar * pSnorm[idx];
      let temp1: number;
      let temp2: number;
      if (m === 0) {
        temp1 = tc[m][n] * cp[m];
        temp2 = tc[m][n] * sp[m];
      } else {
        temp1 = tc[m][n] * cp[m] + tc[n][m - 1] * sp[m];
        temp2 = tc[m][n] * sp[m] - tc[n][m - 1] * cp[m];
      }

      bt -= ar * temp1 * dp[m][n];
      bp += fm[m] * temp2 * par;
      br += fn[n] * temp1 * par;

      if (st === 0 && m === 1) {
        if (n === 1) {
          pp[n] = pp[n - 1];
        } else {
          pp[n] = ct * pp[n - 1] - kMat[m][n] * pp[n - 2];
        }
        const parp = ar * pp[n];
        bpp += fm[m] * temp2 * parp;
      }

      remaining -= 1;
      m += step;
    }
  }

  if (st === 0) {
    bp = bpp;
  } else {
    bp /= st;
  }

  const bx = -bt * ca - br * sa;
  const by = bp;
  return Math.atan2(by, bx) / dtr;
}

/** WMM declination: **west positive**, degrees (matches GSI / nav log). */
export function wmm2025DeclinationWestDeg(
  latDeg: number,
  lonDeg: number,
  decimalYear = WMM2025_EPOCH,
  altitudeKm = 0,
): number {
  const east = wmm2025DeclinationEastDeg(latDeg, lonDeg, decimalYear, altitudeKm);
  return Number.isFinite(east) ? -east : east;
}

export { WMM2025_EPOCH };