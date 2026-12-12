import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionSource,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { family } from "./family";
import { fits } from "./fits";
import { same } from "./same";

/**
 * Read a layer's admitted section endpoint.
 *
 * Returns `null` without a source.
 */
export function endpoint(
  layer: IAutoMovieLoftChain.ILayer,
  expectedWidth?: number,
): IAutoMovieResult<IAutoMovieLoftSectionSource.IEndpoint | null, IAutoMovieGeometryError, null> {
  const source: IAutoMovieLoftSectionSource.IEndpoint | undefined =
    layer.sectionSource;
  if (source === undefined) return { success: true, value: null };
  if (
    !fits(layer, source.binding, expectedWidth) ||
    !same(source.field, source.snapshot) ||
    !family(source.field)
  )
    return refuseGeometry(
      "surface",
      `The present native boundary at station ${layer.y} is stale or malformed.`,
      { path: "$input.layer.sectionSource", value: layer.y },
    );
  return { success: true, value: source };
}
