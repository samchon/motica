import type { IAutoMovieSolidCycle } from "@automovie/interface";

import type { ISolidCyclePrepared } from "./ISolidCyclePrepared";
import type { ISolidCycleWindingCrossing } from "./ISolidCycleWindingCrossing";
import { solidCycleShift } from "./solidCycleShift";
import { solidCycleWindingEnd } from "./solidCycleWindingEnd";

/** Find the stored segments that cross the query's phase ray. */
export function* solidCycleWindingCrossings(
  cycle: Pick<IAutoMovieSolidCycle.ICycle, "chart">,
  v: number,
  period: number | undefined,
  prepared?: ISolidCyclePrepared,
): Generator<ISolidCycleWindingCrossing, void> {
  const p: number = period ?? 2 * Math.PI;
  const n: number = cycle.chart.length;
  for (let index: number = 0; index < n; index++) {
    const a = cycle.chart[index]!;
    const raw = cycle.chart[(index + 1) % n]!;
    const b = prepared?.ends?.[index] ?? solidCycleWindingEnd(a, raw, p);
    const end: number = b.v + b.turn * p;
    const reference: number = (a[1] + end) / 2;
    let translation: number = 0;
    let bv: number = end;
    let w: number = v;
    // Move each segment to the query's cover so sub-ULP query phases
    // keep the two crossings adjacent to the closing vertex.
    if (p > 0) {
      const image: number = -Math.round((reference - v) / p);
      translation = image * p;
      bv = b.v + (b.turn + image) * p;
    } else w = solidCycleShift(v, reference, p);
    const av: number = a[1] + translation;
    if (av > w === bv > w) continue;
    yield {
      index,
      nativePhase: w - translation,
      chordStation: a[0] + ((w - av) * (b.u - a[0])) / (bv - av),
    };
  }
}
