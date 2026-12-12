import type {
  IAutoMovieResult,
  IAutoMovieConstructionParallelAxis,
  IAutoMovieViewAxis,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineViewOutline } from "../../../geometry/AutoMovieEngineViewOutline";
import { copy } from "./copy";
import { create } from "./create";

/**
 * Prepare the source axis from its metre declaration.
 *
 * The declaration is kept for serialization.
 */
export function from(
  declaration: IAutoMovieConstructionParallelAxis,
): IAutoMovieResult<IAutoMovieViewAxis.IAxis, IAutoMovieGeometryError, null> {
  const original: IAutoMovieConstructionParallelAxis = copy(declaration);
  const axis: IAutoMovieResult<IAutoMovieViewAxis.IAxis, IAutoMovieGeometryError, null> = create(
    {
      x: AutoMovieEngineViewOutline.scale(original.origin.x, 1000, 1000),
      y: AutoMovieEngineViewOutline.scale(original.origin.y, 1000, 1000),
      z: AutoMovieEngineViewOutline.scale(original.origin.z, 1000, 1000),
    },
    [original.u.x, original.u.y, original.u.z],
    [original.v.x, original.v.y, original.v.z],
  );
  return !axis.success
    ? axis
    : { success: true, value: { ...axis.value, parallel: original } };
}
