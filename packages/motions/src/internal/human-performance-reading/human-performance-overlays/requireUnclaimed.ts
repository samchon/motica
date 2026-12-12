import type {
  IAutoMovieMotionError,
  AutoMovieMotionHumanChannelClaim,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import { humanChannelClaims } from "../../action-channels/humanChannelClaims";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/** Admit an overlay only where the earlier overlays leave its channels free. */
export function requireUnclaimed(
  person: IAutoMovieMotionHumanSegment.IPerson,
  overlay: Pick<
    IAutoMovieMotionHumanSegment.IOverlay,
    "index" | "entryTime" | "end" | "channels" | "name" | "id"
  >,
): readonly IAutoMovieMotionError[] {
  const errors: IAutoMovieMotionError[] = [];
  for (let i: number = 0; i < overlay.index; ++i) {
    const other: IAutoMovieMotionHumanSegment.IOverlay = person.overlays[i]!;
    const start: number = Math.max(overlay.entryTime, other.entryTime);
    if (Math.min(overlay.end, other.end) <= start + 1e-9) continue;

    const shared: AutoMovieMotionHumanChannelClaim[] = overlay.channels.filter(
      (c: AutoMovieMotionHumanChannelClaim): boolean =>
        humanChannelClaims(other.channels, c) ||
        other.channels.some(
          (o: AutoMovieMotionHumanChannelClaim): boolean =>
            humanChannelClaims([c], o),
        ),
    );
    if (shared.length !== 0)
      errors.push(toHumanMotionError({
        kind: "channel",
        axis: "over",
        value: shared,
        reason: `${overlay.name} claims ${overlay.channels.join(", ")} while ${other.name} (${other.id}) claims ${other.channels.join(", ")}: both take ${shared.join(", ")} from ${start.toFixed(2)} s`,
        fix: `give one of them the other hand, or let ${other.name} end first (put ${overlay.name} after it in the same overlay)`,
      }, start));
  }
  return errors;
}
