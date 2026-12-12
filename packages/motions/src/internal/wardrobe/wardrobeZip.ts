import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanWardrobe,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { readWardrobeAffordance } from "../apparel/hands/readWardrobeAffordance";
import { requireWardrobeFreeHand } from "../apparel/hands/requireWardrobeFreeHand";
import { wardrobeFinding } from "../apparel/hands/wardrobeFinding";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The slider's declared range and current state set the end of the movement.
 * Grip.drive moves the fingers and the prop's visible slider together.
 */
export function wardrobeZip(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanWardrobe>,
  side: AutoMovieHumanSide,
  reverse: boolean,
): IAutoMovieResult<IAutoMovieMotionHumanAuthoring.IPrepare, IAutoMovieMotionError, null> {
  const free = requireWardrobeFreeHand(side, context.entry.holds[side]);
  if (!free.success) return free;
  const prop: string = context.params.prop;
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, prop);
  if (!binding.success) return binding;
  const reader: typeof binding.value = binding.value;
  const found = readWardrobeAffordance(
    reader.prop,
    "zip",
    "slider",
  );
  if (!found.success) return found;
  const slider = found.value;
  if (
    slider.travel === undefined ||
    slider.travel <= 0 ||
    (slider.parts?.length ?? 0) <= 0
  )
    return refuseHumanMotion(wardrobeFinding(
      "opening",
      "zip",
      "the closure must drive visible parts over a positive travel",
    ));
  const base: number = reader.state?.(context.offset).zip ?? 0;
  const travel: number = (reverse ? 0 : slider.travel) - base;
  const target: IAutoMovieMotionFrameTargetSite = {
    type: "site",
    entity: prop,
    site: "zip",
  };
  const measured: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> = AutoMovieMotionHumanReach.prepareMeasure(context, {
    limb: side === "left" ? "leftArm" : "rightArm",
    side,
    target,
    effector: { type: "hand", side, surface: "grip" },
  })(0);
  if (!measured.success) return withContactWarnings(measured, free, found);
  const reach: number = measured.value.travel;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string, string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "approach",
          length: { type: "transport", reach },
          event: false,
        },
        {
          name: "zipHeld",
          length: { type: "transport", reach: Math.abs(travel) },
        },
        { name: "strokeEnd", length: { type: "transport", reach } },
      ],
      names: { end: "relax" },
    });
  if (!timed.success) return withContactWarnings(timed, free, found, measured);
  const phases: IAutoMovieMotionHumanPhases<string> = timed.value;
  const driven: ReturnType<typeof AutoMovieMotionHumanGrip.drive> = AutoMovieMotionHumanGrip.drive(context, {
    phases,
    target,
    effector: { type: "hand", side, surface: "grip" },
    mechanism: { type: "slide", travel },
    time: "zipHeld",
    holdEnd: "strokeEnd",
    end: "end",
  });
  const warnings: readonly IAutoMovieMotionError[] = [...(free.warnings ?? []), ...(found.warnings ?? []), ...(measured.warnings ?? []), ...(timed.warnings ?? []), ...(driven.warnings ?? [])];
  if (!driven.success) return { ...driven, warnings };
  const value: IAutoMovieMotionHumanAuthoring.IPrepare = {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [driven.value],
    decisive: "strokeEnd",
  };
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
