import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import type { AutoMovieMotionHumanExpression } from "../../everyday/AutoMovieMotionHumanExpression";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { CLUTCH_REACH } from "./CLUTCH_REACH";
import { CLUTCH_RETURN } from "./CLUTCH_RETURN";
import { RELEASE_CUTS } from "./RELEASE_CUTS";
import type { IPain } from "./pain-clutch/IPain";
import { LOWER_BACK_TURN } from "./pain-clutch/LOWER_BACK_TURN";
import { PAIN } from "./pain-clutch/PAIN";
import type { PainInstant } from "./pain-clutch/PainInstant";

import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Guard a sore area and clutch it with one free hand.
 *
 * The palm goes to the temple, sternum or side of the neck. A reach behind
 * the body lays the back of the hand on the lower back with its fingers
 * pointing across the waist. The temple and neck use the selected hand's
 * side. The hand makes contact at `grip` after 0.625 s, follows the site's
 * bone, and returns to its entry posture within 0.5 s after `release`.
 * A cut to `stand` or `gesture` opens at `release`.
 *
 * Keefe et al. (1984) observed guarding and touching in low-back pain.
 * The guards, timing and other sites are provisional staging choices.
 *
 * @param context The occurrence with its site, hand and optional dwell.
 * @returns The guard and self-grip with `grip` as its decisive event, or the
 *   findings from admitting the hand, hold time or reachable contact.
 * @see https://pubmed.ncbi.nlm.nih.gov/6238269/
 * @see https://pubmed.ncbi.nlm.nih.gov/40359619/
 */
export function planHumanPainClutch(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExpression.IPainClutch>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { site, hand = "right", hold = 0.75 }: AutoMovieMotionHumanExpression.IPainClutch = context.params;
  const admitted: ReturnType<typeof admitHumanEntryFreeHand> =
    admitHumanEntryFreeHand(context, { side: hand, axis: "hand" });
  if (!admitted.success) return admitted;
  const side: AutoMovieHumanSide = admitted.value;
  const row: IPain = PAIN[site];
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<
    Exclude<PainInstant, "start" | "end">
  >> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "prepare", length: CLUTCH_REACH, fixed: true, event: false },
        { name: "clutch", length: hold, fixed: true, event: false },
        { name: "unwind", length: CLUTCH_RETURN, fixed: true, event: false },
      ],
    });
  if (!timed.success) return withContactWarnings(timed, admitted);
  const phases: IAutoMovieMotionHumanPhases<PainInstant> = timed.value;
  const base: IAutoMovieMotionHumanPreparedPart =
    AutoMovieMotionHumanBase.entered(context, { phases });
  const guard: ReturnType<typeof AutoMovieMotionHumanPose.add> = AutoMovieMotionHumanPose.add(
    context,
    {
      phases,
      start: "start",
      end: "end",
      rise: CLUTCH_REACH,
      fall: CLUTCH_RETURN,
      angles: row.angles,
    },
  );
  if (!guard.success)
    return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      family: "painClutch",
      interrupts: RELEASE_CUTS,
      parts: [guard],
    }), admitted, timed);
  const guarded: IAutoMovieMotionHumanActionContext =
    AutoMovieMotionHumanAuthoring.over(context, [base, guard.value]);
  const contact: ReturnType<typeof AutoMovieMotionHumanGrip.handBack<PainInstant>>
    | ReturnType<typeof AutoMovieMotionHumanGrip.on<PainInstant>> =
    site === "back"
      ? AutoMovieMotionHumanGrip.handBack(guarded, {
          phases,
          side,
          site: "lowerBack",
          contact: "clutch",
          release: "unwind",
          back: "end",
          elbow: { type: "preset", preset: "behind" },
          turn: LOWER_BACK_TURN[side],
        })
      : AutoMovieMotionHumanGrip.on(guarded, {
          phases,
          side,
          target: { type: "site", site: row.regions[side] },
          time: "clutch",
          release: "unwind",
          back: "end",
        });
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    family: "painClutch",
    decisive: "grip",
    interrupts: RELEASE_CUTS,
    parts: [guard, contact],
  }), admitted, timed);
}
