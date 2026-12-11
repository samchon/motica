import { AutoMovieEngineLoftChain } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanSurfaceContext,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanBodySurfaceReadCapHeight } from "../body-surface-read/humanBodySurfaceReadCapHeight";
import { humanBodySurfaceReadEndHeight } from "../body-surface-read/humanBodySurfaceReadEndHeight";

/** Resolve a closing point before any of the chain's vertices are emitted. */
export function humanBodySurfacePolePoint(
  context: IAutoMovieHumanSurfaceContext,
  target: IAutoMovieLoftChain,
  end: "top" | "bottom",
): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
  const retained: AutoMovieVector3Tuple | undefined =
    (target.pole?.end === end ? target.pole.point : undefined) ??
    (target.opposite?.end === end ? target.opposite.point : undefined) ??
    context.poles.get(target.name + ":" + end)?.point;
  if (retained !== undefined) return { success: true, value: retained };
  const station: number = humanBodySurfaceReadCapHeight(target, end) ??
    humanBodySurfaceReadEndHeight(target, end);
  const placed: ReturnType<typeof AutoMovieEngineLoftChain.placement> =
    AutoMovieEngineLoftChain.placement(target, station);
  return placed.success ? { ...placed, value: placed.value.axis } : placed;
}
