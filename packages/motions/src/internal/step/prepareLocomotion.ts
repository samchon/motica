import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { prepareStepShuffleLocomotion } from "../locomotion-shuffle/prepareStepShuffleLocomotion";
import type { IStepLocomotion as IPrepareStepLocomotionStepLocomotion } from "../step-authoring/prepare-step-locomotion/IStepLocomotion";
import { prepare as prepareStepLocomotionPrepare } from "../step-authoring/prepare-step-locomotion/prepare";
import type { IHumanWalkPlan } from "../walk-footprints/IHumanWalkPlan";
import { planHumanWalk } from "../walk-footprints/planHumanWalk";
import { placeStepped } from "./placeStepped";
import { placeWalk } from "./placeWalk";

/** Prepare at a known opening or at the beginning of an unplaced schedule. */
export function prepareLocomotion(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanStep.IMeasureLocomote,
  opening?: number,
): IAutoMovieResult<IAutoMovieMotionHumanStep.IPreparedLocomotion, IAutoMovieMotionError, IAutoMovieMotionHumanStep.IPreparedLocomotion | null> {
  if (props.mode === "shuffle") {
    const shuffle = readHumanValidation(context, () => prepareStepShuffleLocomotion(context, props));
    return shuffle.success ? shuffle.value : shuffle;
  }
  const read = readHumanValidation(context, () => prepareStepLocomotionPrepare(
    context,
    props,
    opening,
  ));
  if (!read.success) return read;
  const prepared = read.value;
  if (!prepared.success)
    return { ...prepared, value: prepared.value === null ? null : steps(prepared.value) };
  if (prepared.value !== undefined) return { ...prepared, value: steps(prepared.value) };
  const readWalk: IAutoMovieResult<ReturnType<typeof planHumanWalk>, IAutoMovieMotionError, null> = readHumanValidation(context, () => planHumanWalk(context, props, opening));
  if (!readWalk.success) return readWalk;
  const walk: ReturnType<typeof planHumanWalk> = readWalk.value;
  if (!walk.success) return walk;
  const plan: IHumanWalkPlan = walk.value;
  const value: IAutoMovieMotionHumanStep.IPreparedLocomotion = {
    end: plan.end,
    place: (window) => placeWalk(context, plan, props, window, opening ?? window.phases.time(window.start)),
  };
  return { ...walk, value };

  function steps(stepped: IPrepareStepLocomotionStepLocomotion): IAutoMovieMotionHumanStep.IPreparedLocomotion {
    return {
      end: stepped.end,
      place: (window) => placeStepped(context, stepped, window, opening ?? window.phases.time(window.start)),
    };
  }
}
