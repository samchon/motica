import { AutoMovieEngineLoftViewSource } from "@automovie/engine";
import type {
  IAutoMovieLoftViewSource,
  IAutoMovieGeometryError,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanResultFailure } from "../../result/humanResultFailure";
import { humanResultContext } from "../../result/humanResultContext";
import type { HumanGlutealParentField } from "./HumanGlutealParentField";

/**
 * Retain the full original source, refusing unavailable direct fullness
 * explicitly.
 */
export function humanGlutealParentPrepare(part: IAutoMovieViewPart): IAutoMovieResult<
  HumanGlutealParentField,
  IAutoMovieGeometryError,
  null
> {
  const result: IAutoMovieLoftViewSource.IResult | null =
    AutoMovieEngineLoftViewSource.create(part);
  if (result === null)
    return humanResultFailure(
      `${part.name}: gluteal contact needs the actual prepared direct-fullness source.`,
      "$input.part",
      part.name,
      "an actual prepared direct-fullness source",
      "construction",
    );
  if (!result.success)
    return humanResultContext(result, part.name);
  return { success: true, value: { part, source: result.value } };
}
