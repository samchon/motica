import type { IAutoMovieSolidCycle } from "@automovie/interface";

import { solidCycleFoot } from "./solidCycleFoot";
import { solidCycleRead } from "./solidCycleRead";
import { solidCycleShift } from "./solidCycleShift";

export function solidCycleHeld(
  cycle: Pick<
    IAutoMovieSolidCycle.ICycle,
    "kind" | "chart" | "along" | "exact" | "segments"
  >,
  u: number,
  v: number,
  period: number | undefined,
): ReturnType<typeof solidCycleRead> {
  if (cycle.segments === undefined) {
    const whole: IAutoMovieSolidCycle.IExact | undefined =
      cycle.exact?.count === cycle.chart.length ? cycle.exact : undefined;
    return whole?.kept !== undefined
      ? whole.kept(u, v)
      : solidCycleRead(cycle, u, v, period);
  }
  const chords = solidCycleRead(cycle, u, v, period);
  if (!chords.success) return chords;
  const at: IAutoMovieSolidCycle.IFoot = solidCycleFoot(cycle, u, v, period);
  const beside: IAutoMovieSolidCycle.IExactSegment | null =
    cycle.segments[at.segment] ?? null;
  if (beside === null || beside.exact.kept === undefined) return chords;

  // The point's side of the chord at its foot against its side of the owner's curve.
  const a: [number, number] = cycle.chart[at.segment]!;
  const b: [number, number] =
    cycle.chart[(at.segment + 1) % cycle.chart.length]!;
  const w: number = solidCycleShift(v, a[1], period);
  const side: number =
    beside.sense *
    ((b[0] - a[0]) * (w - a[1]) -
      (solidCycleShift(b[1], a[1], period) - a[1]) * (u - a[0]));
  const exact = beside.exact.kept(u, v);
  if (!exact.success) return exact;
  return { ...exact, value: side > 0 === exact.value ? !chords.value : chords.value };
}
