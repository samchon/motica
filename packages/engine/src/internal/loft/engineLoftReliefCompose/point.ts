import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftRelief,
  IAutoMovieResult,
} from "@automovie/interface";

import { along } from "../engineLoftRelief/along";
import { height } from "../engineLoftRelief/height";
import { admitPole } from "./admitPole";

/** Add every relief's displacement to a point in place. */
export function point(
  p: AutoMovieVector3Tuple,
  reliefs: readonly IAutoMovieLoftRelief[],
  s: number,
  t: number,
  collapsed: boolean = false,
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  if (reliefs.length === 0) return { success: true, value: null };
  const displaced: AutoMovieVector3Tuple = [...p];
  for (const relief of reliefs) {
    const h: [number, number, number] = height(relief, s, t);
    const pole: ReturnType<typeof admitPole> = admitPole(h, collapsed);
    if (!pole.success) return pole;
    const d: number = h[0];
    if (d === 0) continue;
    const e: ReturnType<typeof along> = along(relief, s, t);
    if (!e.success) return e;
    for (let k: number = 0; k < 3; k++) displaced[k]! += d * e.value[k]!;
  }
  p[0] = displaced[0];
  p[1] = displaced[1];
  p[2] = displaced[2];
  return { success: true, value: null };
}
