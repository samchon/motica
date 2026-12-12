import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCarried,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { HUMAN_CARRIED_CARRIES } from "./HUMAN_CARRIED_CARRIES";
import { HUMAN_CARRIED_TAKE } from "./HUMAN_CARRIED_TAKE";
import { humanCarriedActBearing } from "./humanCarriedActBearing";

/**
 * Hold a person in a named carry: the bearer's hands reach the carry's holds
 * on the person named by `of` over the lift, hold them, and let go over the
 * set-down, with the same parameters as that person's `borne`. Performed over
 * the bearer's own action, it claims only the arms that hold. A lone
 * bearer also takes the carry's stance and tips about its feet by the
 * pair's balance. With two helpers each names the other by `beside`, the one
 * whose carry is the other side's being the second.
 *
 * It lasts `hold` seconds, 2 when absent. Refused: no person carried named
 * (`of`), and as `borne` refuses.
 */
export function humanCarriedBearing(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCarried.IBearing>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const carried: ReturnType<typeof humanCarriedActBearing> = humanCarriedActBearing(context, HUMAN_CARRIED_CARRIES, HUMAN_CARRIED_TAKE);
  if (!carried.success) return carried;
  const result: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    ...carried.value,
    interrupts: {
      any: [{ window: { start: 0, end: 1 }, kind: "inertialize", entry: 0 }],
    },
    overlay: true,
  });
  return carried.warnings === undefined
    ? result
    : { ...result, warnings: [...carried.warnings, ...(result.warnings ?? [])] };
}
