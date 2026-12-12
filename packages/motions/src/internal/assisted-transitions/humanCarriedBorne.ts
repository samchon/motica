import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCarried,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { HUMAN_CARRIED_CARRIES } from "./HUMAN_CARRIED_CARRIES";
import { HUMAN_CARRIED_TAKE } from "./HUMAN_CARRIED_TAKE";
import { humanCarriedActBorne } from "./humanCarriedActBorne";

/**
 * Be carried in a named carry: the body takes the carry's key and rests on
 * its bearer by every contact the carry's solve gives it, each with its load
 * share (`AutoMovieMotionHumanBearing.couple`). The bearer performs `bearing`
 * with the same parameters. Over the first `lift` seconds (`TAKE` when
 * absent) the body is lifted from where it stands onto the bearer, going up
 * before it crosses; over the last `setDown` seconds (none when absent) it is
 * set down below where it rode, on its feet, or laid on the floor with
 * `down: { type: "lie" }` as an assisted lowering of a person who faints. A
 * second helper named by `with` takes the other side of a carry that has one
 * (`HumanCarriedCoupling.PAIRED`: a supported walk, a hand seat), and the
 * body rests on both.
 *
 * It lasts `hold` seconds, 2 when absent, the lift and the set-down inside
 * them. Refused: no bearer, or the person named as their own (`partner`); a
 * second helper on a carry with no other side (`with`); a lift and set-down
 * that leave nothing to hold (`lift`); and the couple's refusals, such as a
 * borne mass no lean of the bearer balances (`extra`).
 */
export function humanCarriedBorne(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCarried.IBorne>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const carried: ReturnType<typeof humanCarriedActBorne> = humanCarriedActBorne(context, HUMAN_CARRIED_CARRIES, HUMAN_CARRIED_TAKE);
  if (!carried.success) return carried;
  const result: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    ...carried.value,
    interrupts: {
      any: [{ window: { start: 0, end: 1 }, kind: "inertialize", entry: 0 }],
    },
    yields: ["head"],
  });
  return carried.warnings === undefined
    ? result
    : { ...result, warnings: [...carried.warnings, ...(result.warnings ?? [])] };
}
