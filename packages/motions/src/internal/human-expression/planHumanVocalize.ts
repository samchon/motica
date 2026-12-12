import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import type { AutoMovieMotionHumanExpression } from "../../everyday/AutoMovieMotionHumanExpression";
import type { IHumanVocalEffort as IVocal } from "./IHumanVocalEffort";
import { RECOVERY_CUTS } from "./RECOVERY_CUTS";
import { VOCAL_EFFORTS as VOCAL } from "./VOCAL_EFFORTS";
import { VOCAL_RECOVERY } from "./VOCAL_RECOVERY";

import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Open the jaw and recruit the upper body for a scream or a shout.
 *
 * A scream opens wide over 0.125 s with the head lifted and shoulders
 * raised, then holds 0.875 s. A shout brings the head forward over 0.25 s
 * and holds 0.375 s. Schulman (1989) measured increased jaw movement in
 * loud speech. The timing and joint angles are provisional stage choices.
 * Sound can start at `voice`. A cut to `stand` or `gesture` opens at
 * `recover`, when the 0.375 s return begins.
 *
 * @param context The occurrence with its vocal kind and optional dwell.
 * @returns The visible vocal effort with `voice` as its decisive event, or a
 *   timing finding such as `phases[1].length` for a negative hold.
 * @see https://pubmed.ncbi.nlm.nih.gov/2921412/
 */
export function planHumanVocalize(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExpression.IVocalize>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { kind, hold }: AutoMovieMotionHumanExpression.IVocalize = context.params;
  const row: IVocal = VOCAL[kind];
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<
    "prepare" | "voice" | "recover"
  >> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "prepare", length: row.rise, fixed: true, event: false },
      { name: "voice", length: hold ?? row.hold, fixed: true },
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
    family: kind,
    decisive: "voice",
    interrupts: RECOVERY_CUTS,
    parts: [
      AutoMovieMotionHumanPose.add(context, {
        phases,
        start: "start",
        end: "end",
        rise: row.rise,
        fall: VOCAL_RECOVERY,
        angles: row.angles,
      }),
    ],
  }), timed);
}
