import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyPreparation,
  IAutoMovieHumanBodySources,
  IAutoMovieHumanParameters,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanBodyPreparationComplete } from "../body-preparation/humanBodyPreparationComplete";
import { humanBodyLawPrepareSources } from "./humanBodyLawPrepareSources";

/**
 * Complete production metadata from the same common context; head and whole
 * bind records are explicitly requested here.
 */
export function humanBodyLawPrepare(
  params: IAutoMovieHumanParameters,
  original?: IAutoMovieHumanBodySources.IOriginal,
): IAutoMovieResult<IAutoMovieHumanBodyPreparation.IOutput, IAutoMovieGeometryError, null> {
  return humanBodyPreparationComplete(
    original ?? humanBodyLawPrepareSources(params),
  );
}
