import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyLane,
  IAutoMovieHumanBodySources,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanBodyLaneInterimOf } from "../body-lane-interim/humanBodyLaneInterimOf";

/** Prepare the same lazy original factories, without evaluating unrelated siblings. */
export function humanBodyPreparationBodyInput(
  context: IAutoMovieHumanBodySources.IOriginal,
): IAutoMovieResult<IAutoMovieHumanBodyLane.IInput, IAutoMovieGeometryError, null> {
  if (context.body !== undefined) return { success: true, value: context.body };
  const trunk = context.trunkSolution();
  if (!trunk.success) return trunk;
  const boundary = context.neckBoundary();
  if (!boundary.success) return boundary;
  const value = humanBodyLaneInterimOf({
    params: context.params,
    solution: trunk.value,
    scale: context.limbs.legs.scale,
    stature: context.stature,
    crotch: context.limbs.crotch,
    trunk: context.trunkInputs,
    neckConnection: boundary.value.connection,
    sources: context.limbSources(),
    frame: context.frame,
  });
  return { success: true, value };
}
