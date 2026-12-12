import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The named affordance of a prop, or a refusal naming the ones it has.
 */
export function find(
  prop: IAutoMovieMotionHumanProp,
  id: string,
  axis: string,
): IAutoMovieResult<IAutoMovieAffordance, IAutoMovieMotionError, null> {
  const found: IAutoMovieAffordance | undefined = prop.affordances?.find(
    (affordance: IAutoMovieAffordance): boolean => affordance.id === id,
  );
  if (found === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis,
      value: id,
      feasible: {
        kind: "alternatives",
        values: (prop.affordances ?? []).map(
          (affordance: IAutoMovieAffordance): string => affordance.id,
        ),
      },
      reason: `${prop.subject} declares no affordance ${id}`,
      fix: `name one of ${prop.subject}'s affordances`,
    });
  return { success: true, value: found };
}
