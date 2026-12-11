import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import type { AutoMovieMotionHumanWardrobe } from "../../dressing/AutoMovieMotionHumanWardrobe";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";

/** Drive the zip from its displayed start to the requested physical stop. */
export function prepareWardrobeZip(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWardrobe.IZip>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { kind, prop, side } = context.params;
  const free: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: "side" });
  if (!free.success) return free;
  const slide: ReturnType<typeof AutoMovieMotionHumanGrip.measureSlide> = AutoMovieMotionHumanGrip.measureSlide(context, {
    prop,
    site: "zip",
    to: kind === "closeZip" ? "forwardStop" : "rest",
    axis: "opening",
  });
  const warnings: readonly IAutoMovieMotionError[] = [
    ...(free.warnings ?? []),
    ...(slide.warnings ?? []),
  ];
  if (!slide.success)
    return warnings.length === 0 ? slide : { ...slide, warnings };
  const { travel, distance }: NonNullable<typeof slide.value> = slide.value;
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
  if (!measured.success) return withContactWarnings(measured, free, slide);
  const reach: number = measured.value.travel;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"approach" | "zipHeld" | "strokeEnd", "relax">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "approach",
          length: { type: "transport", reach },
          event: false,
        },
        {
          name: "zipHeld",
          length: { type: "transport", reach: distance },
        },
        { name: "strokeEnd", length: { type: "transport", reach } },
      ],
      names: { end: "relax" },
    });
  if (!timed.success) return withContactWarnings(timed, free, slide, measured);
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "approach" | "zipHeld" | "strokeEnd" | "relax" | "end"
  > = timed.value;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    family: "wardrobe",
    interrupts: defineHumanCuts({
      rows: [{ target: "any", window: "fromRelax" }],
    }),
    accepts: defineHumanCuts({
      rows: [
        { target: "sit", window: { start: "seated", end: 1 } },
        {
          target: "pickUp",
          window: { start: "lifted", end: 1 },
          keep: ["grip"],
        },
      ],
    }),
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanGrip.drive(context, {
        phases,
        target,
        effector: { type: "hand", side, surface: "grip" },
        mechanism: { type: "slide", travel },
        time: "zipHeld",
        holdEnd: "strokeEnd",
        end: "end",
      }),
    ],
    decisive: "strokeEnd",
  });
  return withContactWarnings(prepared, { warnings }, measured, timed);
}
