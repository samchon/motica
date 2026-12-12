import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanVerdicts,
} from "@automovie/interface";

import { prepareFindSettledHumanSegment } from "../action-placement/prepareFindSettledHumanSegment";
import { findHumanContactLimb } from "../action-preparation/findHumanContactLimb";
import { prepareReadHumanSupports } from "../human-contact-windows/prepareReadHumanSupports";

/** Bind the last entered carrier's supports and the admitted custody windows. */
export function prepareHumanRhythmBearing(
  segments: readonly IAutoMovieMotionHumanVerdicts.ISegment[],
  custody?: readonly IAutoMovieMotionHumanSegment.IHeld[],
): (time: number) => IAutoMovieMotionHumanPerformance.IRhythmBearing {
  const carrier = prepareFindSettledHumanSegment(segments);
  const bearing = new Map(segments.map((segment) => [segment, prepareReadHumanSupports(segment)] as const));
  const left = custody === undefined ? undefined : AutoMovieEngineKeyframeSearch.prepareFirstContaining(
    custody.filter(({ side }) => side === "left"),
  );
  const right = custody === undefined ? undefined : AutoMovieEngineKeyframeSearch.prepareFirstContaining(
    custody.filter(({ side }) => side === "right"),
  );
  return (time: number): IAutoMovieMotionHumanPerformance.IRhythmBearing => {
    const current = carrier(time);
    let leftArm: boolean = left?.(time) !== undefined;
    let rightArm: boolean = right?.(time) !== undefined;
    let trunk: boolean = false;
    if (current !== undefined) {
      for (const contact of bearing.get(current)!(time)) {
        if (contact.load !== undefined && contact.load <= 0) continue;
        const limb: AutoMovieHumanLimb | undefined = findHumanContactLimb(contact.part);
        leftArm ||= limb === "leftArm";
        rightArm ||= limb === "rightArm";
        trunk ||= contact.part === "seat" || contact.part === "back" || contact.part === "chest";
      }
      if (custody === undefined || !leftArm || !rightArm) {
        // A minimal film view can declare grips without a custody table.
        // The stock view uses custody for carried props and active grips
        // with explicit load for fixed bars and other bearing contacts.
        const share: number = Math.min(1, (time - current.offset) / current.motion.end);
        for (const contact of current.motion.contacts) {
          if (contact.kind !== "grip" || share < contact.start ||
              (share >= contact.end && contact.end !== 1)) continue;
          const carries: boolean = custody === undefined && contact.support.kind === "prop" && contact.support.carries !== false;
          if (!carries && ((contact.load ?? 0) <= 0 || time >= current.end)) continue;
          if (contact.part === "leftHand") leftArm = true;
          if (contact.part === "rightHand") rightArm = true;
        }
      }
    }
    return { leftArm, rightArm, trunk };
  };
}
