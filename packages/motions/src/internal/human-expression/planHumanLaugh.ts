import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { AutoMovieMotionHumanRepeat } from "../../authoring/AutoMovieMotionHumanRepeat";
import { LAUGH_PREPARE } from "./LAUGH_PREPARE";
import { RECOVERY_CUTS } from "./RECOVERY_CUTS";
import { VOCAL_RECOVERY } from "./VOCAL_RECOVERY";

import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Laugh in six successive pulses of the jaw, chest and shoulders.
 *
 * The head lifts before `voice`. The six `note` events mark the peaks of
 * the pulses, each timed by the repeat command within a 1.26 s window.
 * Provine and Yong (1991) measured 210–218 ms between laugh notes. The
 * angles, number of notes and entry and recovery times are provisional.
 * A cut to `stand` or `gesture` opens at `recover`.
 *
 * @param context The occurrence and its entry support.
 * @returns The visible laugh with seeded pulses and `voice` as its cue for sound.
 * @see https://doi.org/10.1111/j.1439-0310.1991.tb00298.x
 */
export function planHumanLaugh(
  context: IAutoMovieMotionHumanActionContext,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<
    "prepare" | "voice" | "recover"
  >> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "prepare", length: LAUGH_PREPARE, fixed: true, event: false },
      { name: "voice", length: 1.26, fixed: true },
      { name: "recover", length: VOCAL_RECOVERY, fixed: true },
    ],
  });
  if (!timed.success) return timed;
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "prepare" | "voice" | "recover" | "end"
  > = timed.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    family: "laugh",
    decisive: "voice",
    interrupts: RECOVERY_CUTS,
    parts: [
      AutoMovieMotionHumanPose.add(context, {
        phases,
        start: "start",
        end: "end",
        rise: LAUGH_PREPARE,
        fall: VOCAL_RECOVERY,
        angles: { head: [-6, 0, 0] },
      }),
      AutoMovieMotionHumanRepeat.of(context, {
        phases,
        start: "voice",
        end: "recover",
        count: 6,
        envelope: "sine2",
        events: "note",
        stroke: {
          type: "joint",
          angles: {
            jaw: [15, 0, 0],
            chest: [4, 0, 0],
            leftShoulder: [0, 3, 0],
            rightShoulder: [0, 3, 0],
          },
        },
      }),
    ],
  }), timed);
}
