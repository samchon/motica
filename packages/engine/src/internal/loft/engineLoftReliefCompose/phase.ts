import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftRelief,
  IAutoMovieLoftSurfaceJet,
  IAutoMovieResult,
} from "@automovie/interface";

import { bearing } from "../engineLoftRelief/bearing";
import { direction } from "../engineLoftRelief/direction";
import { height } from "../engineLoftRelief/height";
import { admitPole } from "./admitPole";

/** Add every relief's displacement to a phase reading in place. */
export function phase(
  value: Pick<IAutoMovieLoftSurfaceJet, "p" | "t">,
  reliefs: readonly IAutoMovieLoftRelief[],
  s: number,
  t: number,
  collapsed: boolean = false,
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  if (reliefs.length === 0) return { success: true, value: null };
  const p: AutoMovieVector3Tuple = [...value.p];
  const dt: AutoMovieVector3Tuple = [...value.t];
  for (const relief of reliefs) {
    const h: [number, number, number] = height(relief, s, t);
    const pole: ReturnType<typeof admitPole> = admitPole(h, collapsed);
    if (!pole.success) return pole;
    // A direction field turns with the phase by its own net's phase derivative (`bearing`).
    let e: AutoMovieVector3Tuple;
    let e1: AutoMovieVector3Tuple;
    if (relief.bearing === undefined) [e, e1] = direction(relief, t);
    else {
      const field: ReturnType<typeof bearing> = bearing(relief, s, t);
      if (!field.success) return field;
      ({ direction: e, phase: e1 } = field.value);
    }
    for (let k: number = 0; k < 3; k++) {
      p[k]! += h[0] * e[k]!;
      dt[k]! += h[2] * e[k]! + h[0] * e1[k]!;
    }
  }
  for (let k: number = 0; k < 3; k++) {
    value.p[k] = p[k]!;
    value.t[k] = dt[k]!;
  }
  return { success: true, value: null };
}
