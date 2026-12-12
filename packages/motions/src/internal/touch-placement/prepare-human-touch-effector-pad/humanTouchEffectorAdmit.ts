import type {
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanTouchEffector,
} from "@automovie/interface";

import { HUMAN_TOUCH_EFFECTOR_ADMITS } from "./HUMAN_TOUCH_EFFECTOR_ADMITS";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse an effector whose hand shape does not admit its contact (`ADMITS`):
 * a palm curled relaxed has its fingertips past the palm, so the palm cannot
 * lie on the region: a relaxed palm wiping the mouth has its fingertips 52 mm
 * past the palm along its facing. An effector with a tool is admitted in any
 * shape.
 * Parameter effector: The effector.
 * When the shape is not one its surface admits.
 */
export function humanTouchEffectorAdmit(
  effector: IAutoMovieMotionHumanTouchEffector.IEffector,
): ReturnType<typeof refuseHumanMotion> | undefined {
  if (effector.tool !== undefined) return;
  const admitted: readonly IAutoMovieMotionHumanHand.Shape[] =
    HUMAN_TOUCH_EFFECTOR_ADMITS[effector.surface];
  if (admitted.includes(effector.shape)) return;
  return refuseHumanMotion({
    kind: "parameter",
    axis: "shape",
    value: effector.shape,
    feasible: { kind: "alternatives", values: admitted },
    reason: `a ${effector.surface} contact lies on the hand only in the ${admitted.join(" or ")} shape; ${effector.shape} puts other parts of the hand past it`,
    fix: `lay the ${effector.surface} with the hand ${admitted.join(" or ")}`,
  });
}
