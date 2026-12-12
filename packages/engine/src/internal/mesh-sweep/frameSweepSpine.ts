import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSweepPath,
  IAutoMovieSweepSpine,
} from "@automovie/interface";

import { loadSweepSpine } from "./loadSweepSpine";
import { pathSweepTransport } from "./pathSweepTransport";

/** Compile a spine curve, tangent and rotation-minimizing frames. */
export function frameSweepSpine(
  spine: IAutoMovieSweepSpine,
): IAutoMovieResult<IAutoMovieSweepPath, IAutoMovieGeometryError, null> {
  const loaded = loadSweepSpine(spine, true);
  if (!loaded.success) return loaded;
  return { success: true, value: pathSweepTransport(loaded.value) };
}
