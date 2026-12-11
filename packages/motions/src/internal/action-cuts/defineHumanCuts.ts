import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionLaw, IAutoMovieMotionHumanCut } from "@automovie/interface";

import { prepareHumanCutTable } from "./prepareHumanCutTable";

/**
 * Compile the vocabulary's fixed interrupt rows.
 *
 * A malformed built-in schedule is a broken law declaration. Authored rows
 * use the checked table directly so valid rows and all findings survive.
 */
export function defineHumanCuts(
  definition: IAutoMovieMotionHumanCut.ITable,
): IAutoMovieMotionHumanActionLaw["interrupts"] {
  const result: ReturnType<typeof prepareHumanCutTable> = prepareHumanCutTable(definition);
  if (!result.success) throw new Error(result.errors.map((error: IAutoMovieMotionError): string => error.reason).join(", "));
  return result.value;
}
