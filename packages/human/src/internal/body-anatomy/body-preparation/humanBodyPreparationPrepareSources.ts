import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodySources,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanBodySourcesCreate } from "../body-sources/humanBodySourcesCreate";
import { humanResultFailure } from "../../result/humanResultFailure";
import { humanBodyPreparationTrunkSource } from "./humanBodyPreparationTrunkSource";

/** Resolve the original common definitions without requesting head, body tree or raw geometry. */
export function humanBodyPreparationPrepareSources(
  input: IAutoMovieHumanBodySources.IInput,
): IAutoMovieHumanBodySources.IOriginal {
  let completingLeg: boolean = false;
  const original: IAutoMovieHumanBodySources.IOriginal =
    humanBodySourcesCreate({
      ...input,
      completeLeg: (): IAutoMovieResult<null, IAutoMovieGeometryError> => {
        if (completingLeg)
          throw new Error(
            "The actual trunk parent preparation was reentered before publication",
          );
        completingLeg = true;
        try {
          return completeLeg(original);
        } finally {
          completingLeg = false;
        }
      },
    });
  return original;
}

/**
 * A completed trial is not a final parent when the actual trunk source failed publication.
 */
function completeLeg(context: IAutoMovieHumanBodySources.IOriginal): IAutoMovieResult<null, IAutoMovieGeometryError> {
  const actual = humanBodyPreparationTrunkSource(
    context,
  );
  if (!actual.success) return actual;
  return actual.value.trunk === null
    ? humanResultFailure(
        "The actual coupled trunk parent is unavailable.",
        "trunk",
        actual.value.diagnostics,
        "a trunk that admits its coupled leg source",
        "construction",
      )
    : { success: true, value: null };
}
