import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The wearable's `wear` socket, or the refusal naming the contacts it does
 * declare.
 */
export function socketOf(
  prop: IAutoMovieMotionHumanProp,
  filmTime?: number,
): IAutoMovieResult<IAutoMovieAffordance, IAutoMovieMotionError, null> {
  const affordances: readonly IAutoMovieAffordance[] = prop.affordances ?? [];
  const wear: IAutoMovieAffordance | undefined = affordances.find(
    (a: IAutoMovieAffordance): boolean => a.id === "wear",
  );
  if (wear === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: prop.subject,
      feasible: {
        kind: "alternatives",
        values: affordances.map((a: IAutoMovieAffordance): string => a.id),
      },
      reason: `${prop.subject} declares no wear socket to put on by`,
      fix: "dress in a wearable that declares where it is worn, as AutoMovieArchetypeWearable.create does",
    }, filmTime);
  return { success: true, value: wear };
}
