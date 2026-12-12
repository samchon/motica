import type {
  AutoMovieVector3Tuple,
  AutoMovieVector2Tuple,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { solidDomainJet } from "../solid-trace/solidDomainJet";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { CONSTRUCTION_SEEDS_GRID } from "./CONSTRUCTION_SEEDS_GRID";

/** Find the coarse grid chart point nearest a world point. */
export function createConstructionSeedsNearest(
  surface: IAutoMovieSolidSurface,
  p: Readonly<AutoMovieVector3Tuple>,
): IAutoMovieResult<AutoMovieVector2Tuple, IAutoMovieGeometryError, null> {
  const [u0, u1]: [number, number] = surface.domain ?? [0, 1];
  const period: number = surface.period ?? 1;
  let best: AutoMovieVector2Tuple | null = null;
  let failure: IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | null = null;
  let distance: number = Infinity;
  for (let i: number = 0; i <= CONSTRUCTION_SEEDS_GRID[0]; i++)
    for (let j: number = 0; j < CONSTRUCTION_SEEDS_GRID[1]; j++) {
      const u: number = u0 + ((u1 - u0) * i) / CONSTRUCTION_SEEDS_GRID[0];
      const v: number = (period * j) / CONSTRUCTION_SEEDS_GRID[1];
      const read: ReturnType<typeof solidDomainJet> = solidDomainJet(surface, u, v);
      if (!read.success) {
        failure ??= read;
        continue;
      }
      const at: IAutoMovieSolidSurface.IJet | null = read.value;
      if (at === null) continue;
      const d: number = AutoMovieEngineSolidVector.norm(
        AutoMovieEngineSolidVector.sub(at.p, p),
      );
      if (d < distance) {
        distance = d;
        best = [u, v];
      }
    }
  return best === null
    ? failure ?? refuseGeometry("construction", "The host chart has no samples for a coarse seed.")
    : { success: true, value: best };
}
