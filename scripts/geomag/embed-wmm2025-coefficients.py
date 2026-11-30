#!/usr/bin/env python3
"""Emit src/utils/data/wmm2025Coefficients.generated.ts from NOAA WMM2025.COF (public domain)."""
from __future__ import annotations

import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
OUT = REPO / "src/utils/data/wmm2025Coefficients.generated.ts"


def parse_cof(path: Path) -> tuple[list[list[float]], list[list[float]]]:
    c = [[0.0] * 13 for _ in range(13)]
    cd = [[0.0] * 13 for _ in range(13)]
    for line in path.read_text(encoding="ascii").splitlines():
        line = line.strip()
        if not line or line.startswith("9999"):
            continue
        parts = line.split()
        if len(parts) < 6:
            continue
        n, m = int(parts[0]), int(parts[1])
        gnm, hnm, dgnm, dhnm = map(float, parts[2:6])
        c[m][n] = gnm
        cd[m][n] = dgnm
        if m:
            c[n][m - 1] = hnm
            cd[n][m - 1] = dhnm
    return c, cd


def emit_matrix(name: str, mat: list[list[float]]) -> None:
    sys.stdout.write(f"export const {name}: readonly number[][] = [\n")
    for row in mat:
        sys.stdout.write("  [" + ", ".join(str(v) for v in row) + "],\n")
    sys.stdout.write("];\n")


def main() -> int:
    cof = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    if cof is None or not cof.is_file():
        print("Usage: embed-wmm2025-coefficients.py /path/to/WMM2025.COF", file=sys.stderr)
        return 1
    c, cd = parse_cof(cof)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    header = """/** NOAA WMM2025 — US/UK World Magnetic Model coefficients (public domain).
 * Source: WMM2025.COF (epoch 2025.0). Layout matches NOAA reference software.
 * Regenerate: python scripts/geomag/embed-wmm2025-coefficients.py <WMM2025.COF>
 */
export const WMM2025_EPOCH = 2025.0;
export const WMM2025_MAX_ORD = 12;
"""
    with OUT.open("w", encoding="utf-8") as f:
        f.write(header)
        f.write("\n")
        # matrix emission via temp stdout capture would be messy; inline
        for name, mat in (("WMM2025_C", c), ("WMM2025_CD", cd)):
            f.write(f"export const {name}: readonly number[][] = [\n")
            for row in mat:
                f.write("  [" + ", ".join(str(v) for v in row) + "],\n")
            f.write("];\n\n")
    print(f"Wrote {OUT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())