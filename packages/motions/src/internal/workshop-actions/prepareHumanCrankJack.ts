import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import type { AutoMovieMotionHumanUtensilTasks } from "../../tasks/AutoMovieMotionHumanUtensilTasks";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { prepareWheelStrokePhases } from "./prepareWheelStrokePhases";

/** Grip the crank handle and move the jack on its declared articulation. */
export function prepareHumanCrankJack(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.IJackCrank>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { handle, side, angle } = context.params;
  const free: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: "side" });
  if (!free.success) return free;
  const clock: ReturnType<typeof prepareWheelStrokePhases> =
    prepareWheelStrokePhases(context, context.params);
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [AutoMovieMotionHumanGrip.drive(context, {
      phases,
      target: handle,
      effector: { type: "hand", surface: "grip", side },
      mechanism: { type: "turn", angle },
      time: "engaged",
      holdEnd: "turned",
      end: "returned",
    })],
    decisive: "turned",
    family: "crankJack",
  });
  return free.warnings === undefined ? prepared
    : { ...prepared, warnings: [...free.warnings, ...(prepared.warnings ?? [])] };
}
