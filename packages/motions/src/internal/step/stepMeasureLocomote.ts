import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStep,
} from "@automovie/interface";

import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { prepareStepShuffleLocomotion } from "../locomotion-shuffle/prepareStepShuffleLocomotion";
import { prepare as prepareStepLocomotionPrepare } from "../step-authoring/prepare-step-locomotion/prepare";
import type { IHumanWalkStep } from "../walk-footprints/IHumanWalkStep";
import { planHumanWalk } from "../walk-footprints/planHumanWalk";
import { measureStepped } from "./measureStepped";
import type { IHumanWalkPlan } from "../walk-footprints/IHumanWalkPlan";

/**
 * Read a locomotion's seconds and footfalls for this body.
 */
export function stepMeasureLocomote(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanStep.IMeasureLocomote,
): IAutoMovieMotionHumanStep.ILocomoteMeasure {
  const read = readHumanValidation(context, (): IAutoMovieMotionHumanStep.ILocomoteMeasure => {
    if (props.mode === "shuffle") {
      const shuffle: ReturnType<typeof prepareStepShuffleLocomotion> = prepareStepShuffleLocomotion(context, props);
      if (!shuffle.success && shuffle.value === null) return { ...shuffle, value: null };
      return { ...shuffle, value: shuffle.value!.measure() };
    }
    const stepped = prepareStepLocomotionPrepare(
      context,
      props,
    );
    if (!stepped.success)
      return { ...stepped, value: stepped.value === null ? null : measureStepped(context, stepped.value) };
    if (stepped.value !== undefined)
      return { ...stepped, value: measureStepped(context, stepped.value) };
    const planned: ReturnType<typeof planHumanWalk> = planHumanWalk(context, props);
    if (!planned.success) return planned;
    const plan: IHumanWalkPlan = planned.value;
    return {
      ...planned,
      value: {
        duration: plan.end,
        footfalls: plan.steps.map(
          (step: IHumanWalkStep): IAutoMovieMotionHumanStep.ILocomoteFootfall => ({
            side: step.side,
            time: step.lands,
            point: step.contact ?? AutoMovieEngineVector3.horizontal(step.ankle),
          }),
        ),
      },
    };
  });
  return read.success ? read.value : read;
}
