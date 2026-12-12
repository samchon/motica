import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import type { IStepLocomotionStage as IPlaceStepLocomotionStepLocomotionStage } from "../step-authoring/place-step-locomotion/IStepLocomotionStage";
import { place as placeStepLocomotionPlace } from "../step-authoring/place-step-locomotion/place";
import type { IStepLocomotion as IPrepareStepLocomotionStepLocomotion } from "../step-authoring/prepare-step-locomotion/IStepLocomotion";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { admitStepMovingOpening } from "../step-authoring/prepare-step-locomotion-turn/admitStepMovingOpening";

/** Place a stepped schedule without replanning its gait or fitting its feet. */
export function placeStepped<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  stepped: IPrepareStepLocomotionStepLocomotion,
  window: IAutoMovieMotionHumanStep.ILocomoteWindow<Instant>,
  start: number,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  if (stepped.stages[0]?.moving === true) {
    const opened: ReturnType<typeof admitStepMovingOpening> = admitStepMovingOpening(context, start);
    if (!opened.success) return opened;
  }
  const end: number = window.phases.time(window.end);
  const arrival: number = start + stepped.end;
  const admitted = admitHumanNumericRange("end", end, {
    kind: "range", minimum: arrival, maximum: null, unit: "s",
  });
  if (!admitted.success)
    return { ...admitted, value: AutoMovieMotionHumanBase.entered(context, { phases: window.phases }) };
  if (stepped.stages.length === 0)
    return { success: true, value: AutoMovieMotionHumanBase.entered(context, { phases: window.phases }) };
  const stages: IPlaceStepLocomotionStepLocomotionStage[] = stepped.stages.map(
    (stage: IPlaceStepLocomotionStepLocomotionStage): IPlaceStepLocomotionStepLocomotionStage => ({
      ...stage,
      start: start + stage.start,
    }),
  );
  const part: IAutoMovieMotionHumanPreparedPart = placeStepLocomotionPlace(
    context.entry,
    stages,
    arrival,
    window.phases.end,
    stepped.arrives,
  );
  return { success: true, value: stepped.profile === undefined
    ? part
    : {
        ...part,
        variations: [...stepped.profile.uses, ...part.variations],
      } };
}
