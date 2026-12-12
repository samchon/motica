import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { handToFace } from "../held-prop/handToFace";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { prepareHumanAuthoringResult } from "../part-composition/prepareHumanAuthoring";

/** Read the left wrist at `atWatch` and bring it back after the hold. */
export function checkWatch(
  context: IAutoMovieMotionHumanActionContext,
): ReturnType<typeof prepareHumanAuthoringResult> {
  const hand = admitHumanEntryFreeHand(context, { side: "left", axis: "hand" });
  if (!hand.success) return hand;
  const task = handToFace.plan({
      ...context,
      params: {
        hand: "left",
        kind: {
          type: "row",
          row: {
            region: null,
            effector: {
              surface: "wrist",
              shape: "relaxed",
              facing: "palm",
              along: "fingers",
            },
            kind: "hold",
            count: 1,
            hold: 1.5,
            tangent: "across",
            head: 20,
            at: "atWatch",
          },
        },
      },
    });
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(task, context);
  if (placed.value === null) return noHumanMotionValue(placed);
  const motion: typeof placed.value = placed.value;
  return prepareHumanAuthoringResult(context, {
    phases: { end: motion.end, events: () => [] },
    base: { ...placed, value: prepareHumanPlan(motion) },
    parts: [],
    decisive: "atWatch",
    interrupts: handToFace.interrupts,
    overlay: handToFace.overlay,
  });
}
