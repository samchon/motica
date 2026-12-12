import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

import { createArchetypeError } from "./createArchetypeError";
import type { IArchetypeErrorInput } from "./IArchetypeErrorInput";
import { refusedArchetypeConstruction } from "./refusedArchetypeConstruction";

/** Returns one recoverable authoring finding with its canonical input path. */
export function refuseArchetypeOperation(
  finding: IArchetypeErrorInput,
): IAutoMovieResult.IFailure<null, IAutoMovieArchetypeError> {
  return refusedArchetypeConstruction([createArchetypeError(finding)]);
}
