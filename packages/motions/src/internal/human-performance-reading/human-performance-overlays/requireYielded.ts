import type {
  IAutoMovieMotionError,
  AutoMovieMotionHumanActionKey,
  AutoMovieMotionHumanChannelClaim,
  AutoMovieHumanLimb,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionInterval,
} from "@automovie/interface";

import { humanChannelClaims } from "../../action-channels/humanChannelClaims";
import { findHumanContactLimb } from "../../action-preparation/findHumanContactLimb";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/**
 * Refuses a claimed channel that the carrier keeps or needs for a bearing
 * arm in the shared span.
 */
export function requireYielded(
  carrier: Pick<IAutoMovieMotionHumanSegment, "motion" | "name" | "id" | "offset">,
  name: AutoMovieMotionHumanActionKey,
  channels: readonly AutoMovieMotionHumanChannelClaim[],
  span: IAutoMovieMotionInterval,
): readonly IAutoMovieMotionError[] {
  const support: AutoMovieMotionHumanChannelClaim[] = [];
  for (const contact of carrier.motion.contacts) {
    if (
      contact.load === 0 || contact.kind === "grip" || contact.kind === "strike" ||
      span.end <= carrier.offset + contact.start * carrier.motion.end + 1e-9 ||
      (contact.end < 1 && carrier.offset + contact.end * carrier.motion.end <= span.start + 1e-9)
    )
      continue;
    const limb: AutoMovieHumanLimb | undefined =
      findHumanContactLimb(contact.part);
    if (limb === "leftArm") support.push("leftHand", limb);
    else if (limb === "rightArm") support.push("rightHand", limb);
  }
  const yielded: readonly AutoMovieMotionHumanChannelClaim[] =
    (carrier.motion.yields ?? []).filter(
      (channel: AutoMovieMotionHumanChannelClaim): boolean =>
        !humanChannelClaims(support, channel),
    );

  // A yielded hand covers its digits. Yielding one digit does not give
  // up the rest of the hand.
  const kept: AutoMovieMotionHumanChannelClaim[] = channels.filter(
    (c: AutoMovieMotionHumanChannelClaim): boolean =>
      !humanChannelClaims(yielded, c),
  );
  return kept.length === 0 ? [] : [toHumanMotionError({
      kind: "channel",
      axis: "over",
      value: kept,
      feasible: { kind: "alternatives", values: [...yielded] },
      reason: `${name} claims ${channels.join(", ")}, and ${carrier.name} (${carrier.id}) keeps ${kept.join(", ")} for itself (it yields ${yielded.join(", ") || "nothing"})`,
      fix: `end ${name} before ${carrier.name} begins, use a yielded channel, or perform ${name} as an action of its own`,
    }, span.start)];
}
