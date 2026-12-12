import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import type { AutoMovieMotionHumanWardrobe } from "../../dressing/AutoMovieMotionHumanWardrobe";
import { WARDROBE_RECOVERY_CUTS } from "./WARDROBE_RECOVERY_CUTS";
import { prepareWardrobeOverheadPhases } from "./prepareWardrobeOverheadPhases";

/** Seat the helmet with opposed grips until custody transfers to the head. */
export function prepareWardrobeDressHelmet(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWardrobe.IHelmet>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { prop }: AutoMovieMotionHumanWardrobe.IHelmet = context.params;
  const timing: ReturnType<typeof prepareWardrobeOverheadPhases> = prepareWardrobeOverheadPhases(
    context,
    context.params,
  );
  if (!timing.success) return timing;
  const phases: typeof timing.value = timing.value;
  const part: ReturnType<typeof AutoMovieMotionHumanReach.overHead> = AutoMovieMotionHumanReach.overHead(context, {
    phases,
    prop,
    wear: "wear",
    times: { lifted: "lifted", placed: "placed", release: "release" },
  });
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [part],
    family: "dress",
    decisive: "release",
    interrupts: WARDROBE_RECOVERY_CUTS,
  }), timing);
}
