import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftRelief,
  IAutoMovieLoftSurfaceJet,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../../geometry/AutoMovieEngineSolidVector";
import { bearing } from "../engineLoftRelief/bearing";
import { direction } from "../engineLoftRelief/direction";
import { jet as reliefJet } from "../engineLoftRelief/jet";

/** Add every relief's displacement jet to a surface jet in place. */
export function jet(
  target: IAutoMovieLoftSurfaceJet,
  reliefs: readonly IAutoMovieLoftRelief[],
  s: number,
  t: number,
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  if (reliefs.length === 0) return { success: true, value: null };
  const value: IAutoMovieLoftSurfaceJet = { ...target };
  for (const relief of reliefs) {
    const h: number[] = reliefJet(relief, s, t);
    if (h.every((x: number): boolean => x === 0)) continue;
    if (relief.bearing !== undefined) {
      // A direction field varies along the station as well: the product rule over `h e` with every partial of `e`.
      const field: ReturnType<typeof bearing> = bearing(relief, s, t);
      if (!field.success) return field;
      const {
        direction: e,
        station: es,
        phase: et,
        stationSecond: ess,
        stationPhase: est,
        phaseSecond: ett,
      } = field.value;
      value.p = AutoMovieEngineSolidVector.sum(value.p, AutoMovieEngineSolidVector.scale(e, h[0]!));
      value.s = AutoMovieEngineSolidVector.sum(value.s, AutoMovieEngineSolidVector.scale(e, h[1]!), AutoMovieEngineSolidVector.scale(es, h[0]!));
      value.t = AutoMovieEngineSolidVector.sum(value.t, AutoMovieEngineSolidVector.scale(e, h[2]!), AutoMovieEngineSolidVector.scale(et, h[0]!));
      value.ss = AutoMovieEngineSolidVector.sum(
        value.ss,
        AutoMovieEngineSolidVector.scale(e, h[3]!),
        AutoMovieEngineSolidVector.scale(es, 2 * h[1]!),
        AutoMovieEngineSolidVector.scale(ess, h[0]!),
      );
      value.st = AutoMovieEngineSolidVector.sum(
        value.st,
        AutoMovieEngineSolidVector.scale(e, h[4]!),
        AutoMovieEngineSolidVector.scale(et, h[1]!),
        AutoMovieEngineSolidVector.scale(es, h[2]!),
        AutoMovieEngineSolidVector.scale(est, h[0]!),
      );
      value.tt = AutoMovieEngineSolidVector.sum(
        value.tt,
        AutoMovieEngineSolidVector.scale(e, h[5]!),
        AutoMovieEngineSolidVector.scale(et, 2 * h[2]!),
        AutoMovieEngineSolidVector.scale(ett, h[0]!),
      );
      continue;
    }
    const [e, e1, e2]: [
      AutoMovieVector3Tuple,
      AutoMovieVector3Tuple,
      AutoMovieVector3Tuple,
    ] = direction(relief, t);
    value.p = AutoMovieEngineSolidVector.sum(value.p, AutoMovieEngineSolidVector.scale(e, h[0]!));
    value.s = AutoMovieEngineSolidVector.sum(value.s, AutoMovieEngineSolidVector.scale(e, h[1]!));
    value.t = AutoMovieEngineSolidVector.sum(AutoMovieEngineSolidVector.sum(value.t, AutoMovieEngineSolidVector.scale(e, h[2]!)), AutoMovieEngineSolidVector.scale(e1, h[0]!));
    value.ss = AutoMovieEngineSolidVector.sum(value.ss, AutoMovieEngineSolidVector.scale(e, h[3]!));
    value.st = AutoMovieEngineSolidVector.sum(AutoMovieEngineSolidVector.sum(value.st, AutoMovieEngineSolidVector.scale(e, h[4]!)), AutoMovieEngineSolidVector.scale(e1, h[1]!));
    value.tt = AutoMovieEngineSolidVector.sum(
      AutoMovieEngineSolidVector.sum(AutoMovieEngineSolidVector.sum(value.tt, AutoMovieEngineSolidVector.scale(e, h[5]!)), AutoMovieEngineSolidVector.scale(e1, 2 * h[2]!)),
      AutoMovieEngineSolidVector.scale(e2, h[0]!),
    );
  }
  Object.assign(target, value);
  return { success: true, value: null };
}
