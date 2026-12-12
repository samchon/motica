import type { IAutoMovieMotionHumanProp } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";


/**
 * A fixed aperture and a level frame give the rule its scoring plane.
 */
export function invalidGoal(
  goal: IAutoMovieMotionHumanProp,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "affordance",
    axis: "goal",
    value: goal.subject,
    reason:
      "a goal needs a fixed, upright mouth aperture at the waterline",
    fix: "bind the goal as a fixed prop with its mouth facing into the field",
  }, 0);
}
