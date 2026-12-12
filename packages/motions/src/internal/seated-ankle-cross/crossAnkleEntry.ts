import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanMountGrounded } from "../rider-placement/mount-transfers/humanMountGrounded";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Admit a chair entry with two grounded feet for an ankle cross.
 *
 * Refuse an astride or moving seat, an absent seat support, or either ungrounded foot.
 * @param context The body and its entry, carrier and seat prop readers.
 * @param side The leg that lifts.
 * @throws {Error} When the seated supports cannot bear the cross.
 */
export function crossAnkleEntry(
  context: Pick<IAutoMovieMotionHumanActionContext, "body" | "entry" | "carrier" | "prop">,
  side: AutoMovieHumanSide,
): IAutoMovieResult<readonly IAutoMovieMotionHumanEntryState.ISupport[], IAutoMovieMotionError, null> {
  const { body, entry }: typeof context = context;
  const seat: IAutoMovieMotionHumanEntryState.ISupport | undefined = entry.supports.find(
    (item: IAutoMovieMotionHumanEntryState.ISupport): boolean => item.part === "seat" && item.kind === "seat",
  );
  const feet: readonly IAutoMovieMotionHumanEntryState.ISupport[] = entry.supports.filter(
    (item: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
      (item.part === "leftFoot" || item.part === "rightFoot") && item.kind === "plant" && item.support.kind === "ground",
  );
  if (
    context.carrier !== undefined ||
    entry.base.kind !== "seated" ||
    entry.base.seat === undefined ||
    entry.base.seat.astride === true ||
    seat === undefined ||
    seat.support.kind === "person" ||
    (seat.support.kind === "prop" && context.prop(seat.support.subject).prop.motion !== undefined) ||
    !feet.some((item: IAutoMovieMotionHumanEntryState.ISupport): boolean => item.part === "leftFoot") ||
    !feet.some((item: IAutoMovieMotionHumanEntryState.ISupport): boolean => item.part === "rightFoot") ||
    !humanMountGrounded(body, entry.feet[side]) ||
    !humanMountGrounded(body, entry.feet[side === "left" ? "right" : "left"])
  )
    return refuseHumanMotion({
      kind: "base",
      axis: "base",
      value: entry.base.kind,
      feasible: { kind: "alternatives", values: ["sit"] },
      reason: "crossing an ankle over a knee needs a stationary chair and two grounded feet at entry",
      fix: "finish sitting with both feet on the ground before crossing",
    });
  return { success: true, value: feet };
}
