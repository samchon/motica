import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionParams,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanStep,
} from "../../authoring/index";
import { DOUBLE_SUPPORT } from "./DOUBLE_SUPPORT";
import { SETTLE } from "./SETTLE";
import { STEP_OVER_CUTS } from "./STEP_OVER_CUTS";
import type { StepOverInstant } from "./StepOverInstant";

/**
 * Steps over a fixed kerb or hurdle and settles with both feet beyond it.
 */
export function standingTransitionsStepOver(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanActionParams["stepOver"]
  >,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const {
    obstacle,
    manner,
    ...landing
  }: IAutoMovieMotionHumanActionParams["stepOver"] = context.params;
  const measured = AutoMovieMotionHumanStep.measureOver(context, {
      obstacle,
      ...(landing.lead === undefined ? {} : { lead: landing.lead }),
  });
  if (!measured.success) return measured;
  const { lead, trail }: typeof measured.value = measured.value;
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<StepOverInstant>, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      ...(manner === undefined ? {} : { manner }),
      phases: [
        { name: "prepare", length: DOUBLE_SUPPORT, event: false },
        { name: "leadToeOff", length: lead },
        { name: "leadContact", length: DOUBLE_SUPPORT },
        { name: "trailToeOff", length: trail },
        { name: "trailContact", length: SETTLE },
      ],
    });
  if (!clock.success) return withContactWarnings(clock, measured);
  const phases: IAutoMovieMotionHumanPhases<StepOverInstant> = clock.value;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanStep.over(context, {
      ...landing,
      phases,
      obstacle,
      times: {
        leadToeOff: "leadToeOff",
        leadContact: "leadContact",
        trailToeOff: "trailToeOff",
        trailContact: "trailContact",
      },
    }),
    parts: [],
    interrupts: STEP_OVER_CUTS,
  });
  return withContactWarnings(prepared, measured, clock);
}
