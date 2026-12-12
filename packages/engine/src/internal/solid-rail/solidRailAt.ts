import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidAtlas,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidRail,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { solidRailExplain } from "./solidRailExplain";

export function solidRailAt(
  part: IAutoMovieSolidSurface,
  host: IAutoMovieSolidAtlas,
  curve: IAutoMovieSolidIntersection.IPoint,
  keep: IAutoMovieSolidRail.Keep,
  partWidth: IAutoMovieSolidRail.IAtPartWidth,
  hostWidth: number,
  mode: IAutoMovieSolidRail.Mode = "station",
  toward?: IAutoMovieSolidRail.IToward,
  lean: number = 1,
  projectLeanAtRail: boolean = false,
): IAutoMovieResult<IAutoMovieSolidRail.IRail | null, IAutoMovieGeometryError, null> {
  const { rail, errors, warnings } = solidRailExplain(
    part,
    host,
    curve,
    keep,
    partWidth,
    hostWidth,
    mode,
    toward,
    lean,
    projectLeanAtRail,
  );
  const findings = warnings === undefined ? {} : { warnings };
  return errors === undefined
    ? { success: true, value: rail, ...findings }
    : { success: false, value: null, errors, ...findings };
}
