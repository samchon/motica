import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidJoin,
  IAutoMovieSolidRail,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { solidRibbonFromJet } from "./solidRibbonOf";

/**
 * Build host-first and part-last ribbons scaled to their chord.
 *
 * Reads the rail's preimages and both source jets; returns the rail and the
 * host-oriented outward vector. Nonzero cross-speeds remain a premise.
 */
export function solidJoinRibbons(
  part: IAutoMovieSolidSurface,
  host: IAutoMovieSolidSurface,
  rail: IAutoMovieSolidRail.IRail,
): IAutoMovieResult<IAutoMovieSolidJoin.IColumn, IAutoMovieGeometryError, null> {
  const chord: number = AutoMovieEngineSolidVector.norm(
    AutoMovieEngineSolidVector.sub(rail.partPoint, rail.hostPoint),
  );
  const base = host.jet(rail.host[0], rail.host[1]);
  if (!base.success) return base;
  const b = base.value;
  const hostSpeed: number = AutoMovieEngineSolidVector.norm(
    AutoMovieEngineSolidVector.combine([
      [rail.across[0], b.u],
      [rail.across[1], b.v],
    ]),
  );
  const attached = part.jet(rail.s, rail.phi);
  if (!attached.success) return attached;
  const a = attached.value;
  const partSpeed: number = AutoMovieEngineSolidVector.norm(
    AutoMovieEngineSolidVector.combine([
      [rail.partAcross[0], a.u],
      [rail.partAcross[1], a.v],
    ]),
  );
  return {
    success: true,
    value: {
      rail,
      start: solidRibbonFromJet(b, -rail.across[0], -rail.across[1], chord / hostSpeed),
      end: solidRibbonFromJet(a, rail.partAcross[0], rail.partAcross[1], chord / partSpeed),
      outward: AutoMovieEngineSolidVector.cross(b.u, b.v).map(
        (x: number): number => x * host.orientation,
      ) as AutoMovieVector3Tuple,
    },
  };
}
