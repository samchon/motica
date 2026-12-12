import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanStep,
  IAutoMovieMotionHumanVariation,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanDefaults,
} from "../../authoring/AutoMovieMotionHumanDefaults";
import {
  AutoMovieMotionHumanVariation,
} from "../../authoring/AutoMovieMotionHumanVariation";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { climbStairsStepTiming } from "./climbStairsStepTiming";
import { planHumanClimb } from "./planHumanClimb";
import { STAIR_STEP } from "./prepare-stair-climb/STAIR_STEP";

/** Prepare the climb using one duration draw per step, in step order. */
export function prepareStairClimb<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanStep.IClimb<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const measured: ReturnType<typeof climbStairsStepTiming> = climbStairsStepTiming(context.body, props);
  if (!measured.success) return humanValidationFailure(context, measured.errors);
  function read(key: IAutoMovieMotionHumanDefault.INumericValue["key"]): IAutoMovieMotionHumanDefault.INumbered {
    return AutoMovieMotionHumanDefaults.number(context, { key });
  }
  const clearance: IAutoMovieMotionHumanDefault.INumbered =
    read("stairs.clearance");
  const edge: IAutoMovieMotionHumanDefault.INumbered = read("stairs.edge");
  const swing: IAutoMovieMotionHumanDefault.INumbered =
    read("stairs.swingShare");
  const lean: IAutoMovieMotionHumanDefault.INumbered = read("stairs.lean");
  const settle: IAutoMovieMotionHumanDefault.INumbered =
    read("stairs.settle");
  const start: IAutoMovieMotionHumanDefault.INumbered = read("stairs.start");
  // Each step's own time, drawn step by step around the cadence's.
  const durations: IAutoMovieMotionHumanVariation.IQuantified[] = Array.from(
    { length: measured.value.steps },
    (_: unknown, j: number): IAutoMovieMotionHumanVariation.IQuantified =>
      AutoMovieMotionHumanVariation.quantity(context, {
        range: STAIR_STEP,
        repeat: j,
      }),
  );
  const planned: ReturnType<typeof planHumanClimb<Instant>> = planHumanClimb(context, props, {
    count: measured.value.count,
    clearance: clearance.value,
    edge: edge.value,
    swing: swing.value,
    lean: lean.value,
    start: start.value,
    durations: durations.map(
      (d: IAutoMovieMotionHumanVariation.IQuantified): number => d.value,
    ),
  });
  const plan = planned.value;
  if (plan === null) return noHumanMotionValue(planned);
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPlan(
    {
      ...plan,
      variations: durations.map(
        (
          d: IAutoMovieMotionHumanVariation.IQuantified,
        ): IAutoMovieMotionHumanVariation.IUse => d.use,
      ),
      defaults: [
        clearance.use,
        edge.use,
        swing.use,
        ...(props.direction === "down" ? [] : [lean.use]),
        settle.use,
        ...(props.start === undefined ? [start.use] : []),
      ],
    },
    {
      name: "climb",
      channels: [
        "root",
        "trunk",
        "leftLeg",
        "rightLeg",
        "leftArm",
        "rightArm",
        ...(props.rail === undefined
          ? []
          : [
              props.rail.hand === "left"
                ? ("leftHand" as const)
                : ("rightHand" as const),
            ]),
      ],
      start: 0,
      end: plan.end,
    },
  );
  return { ...planned, value };
}
