import {
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanSeamConstruction,
  IAutoMovieLoftChain,
  IAutoMovieLoftSurfaceJet,
  IAutoMovieResult,
} from "@automovie/interface";

import { HumanBodyStripH } from "./HumanBodyStripH";
import { humanBodyStripSurface } from "./humanBodyStripSurface";

/**
 * First fundamental form `[P_t . P_t, P_t . P_s, P_s . P_s]` of a chain at
 * a chart point, phase first: from its jet where it carries one, otherwise
 * from central differences of its points over H mm of station and
 * 1e-4 rad of phase.
 */
export function humanBodyStripMetric(
  chain: IAutoMovieLoftChain,
  s: number,
  t: number,
  jet: IAutoMovieLoftSurfaceJet | null,
): IAutoMovieResult<IAutoMovieHumanSeamConstruction.SquareMetric, IAutoMovieGeometryError, null> {
  const warnings: IAutoMovieGeometryError[] = [];
  let Pt: AutoMovieVector3Tuple;
  let Ps: AutoMovieVector3Tuple;
  if (jet !== null) {
    Pt = jet.t;
    Ps = jet.s;
  } else {
    const phaseHi: ReturnType<typeof humanBodyStripSurface> = humanBodyStripSurface(chain, s, t + 1e-4);
    if (phaseHi.warnings !== undefined) warnings.push(...phaseHi.warnings);
    if (!phaseHi.success) return { ...phaseHi, warnings };
    const phaseLo: ReturnType<typeof humanBodyStripSurface> = humanBodyStripSurface(chain, s, t - 1e-4);
    if (phaseLo.warnings !== undefined) warnings.push(...phaseLo.warnings);
    if (!phaseLo.success) return { ...phaseLo, warnings };
    const stationHi: ReturnType<typeof humanBodyStripSurface> = humanBodyStripSurface(chain, s + HumanBodyStripH, t);
    if (stationHi.warnings !== undefined) warnings.push(...stationHi.warnings);
    if (!stationHi.success) return { ...stationHi, warnings };
    const stationLo: ReturnType<typeof humanBodyStripSurface> = humanBodyStripSurface(chain, s - HumanBodyStripH, t);
    if (stationLo.warnings !== undefined) warnings.push(...stationLo.warnings);
    if (!stationLo.success) return { ...stationLo, warnings };
    Pt = AutoMovieEngineSolidVector.scale(
      AutoMovieEngineSolidVector.sum(
        phaseHi.value,
        AutoMovieEngineSolidVector.scale(phaseLo.value, -1),
      ),
      1 / 2e-4,
    );
    Ps = AutoMovieEngineSolidVector.scale(
      AutoMovieEngineSolidVector.sum(stationHi.value, AutoMovieEngineSolidVector.scale(stationLo.value, -1)),
      1 / (2 * HumanBodyStripH),
    );
  }
  return {
    success: true,
    warnings,
    value: [
      AutoMovieEngineSolidVector.dot(Pt, Pt),
      AutoMovieEngineSolidVector.dot(Pt, Ps),
      AutoMovieEngineSolidVector.dot(Ps, Ps),
    ],
  };
}
