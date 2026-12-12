import { AutoMovieEngineLoftPoint } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodySurfaceNormals,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_BODY_SURFACE_NORMALS_STEP } from "./HUMAN_BODY_SURFACE_NORMALS_STEP";

/** Sections at a station and STEP mm to either side, clamped into the chain. */
export function humanBodySurfaceNormalsStationJet(
  target: IAutoMovieLoftChain,
  s: number,
): IAutoMovieResult<
  IAutoMovieHumanBodySurfaceNormals.IStationJet,
  IAutoMovieGeometryError,
  null
> {
  const bottom: number = target.layers[0]!.y;
  const top: number = target.layers[target.layers.length - 1]!.y;
  const here = AutoMovieEngineLoftPoint.phaseSampler(target, s);
  if (!here.success) return here;
  const lo = AutoMovieEngineLoftPoint.sampler(
    target,
    Math.max(bottom, s - HUMAN_BODY_SURFACE_NORMALS_STEP),
  );
  if (!lo.success) return lo;
  const hi = AutoMovieEngineLoftPoint.sampler(
    target,
    Math.min(top, s + HUMAN_BODY_SURFACE_NORMALS_STEP),
  );
  if (!hi.success) return hi;
  return {
    success: true,
    value: { here: here.value, lo: { at: lo.value }, hi: { at: hi.value } },
  };
}
