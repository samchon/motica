import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanPhases,
} from "../../authoring/index";
import type { AutoMovieMotionHumanVehicleRiding } from "../../carrier/AutoMovieMotionHumanVehicleRiding";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Push left, push right, then coast or brake on two worn roller skates.
 */
export function vehicleRidingRollerSkate(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanVehicleRiding.IRollerSkate>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { leftPush, rightPush, coast, crouch, ...route }: AutoMovieMotionHumanVehicleRiding.IRollerSkate = context.params;
  for (const [axis, time] of Object.entries({ leftPush, rightPush, coast })) {
    const duration: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, time, {
      kind: "range", minimum: 0, maximum: Number.MAX_VALUE, open: "minimum", unit: "s",
    });
    if (!duration.success) return duration;
  }
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"leftPush" | "rightPush" | "coast">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      {
        name: "leftPush",
        length: leftPush,
        fixed: true,
      },
      {
        name: "rightPush",
        length: rightPush,
        fixed: true,
      },
      {
        name: "coast",
        length: coast,
        fixed: true,
      },
    ],
  });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  const glide: ReturnType<typeof AutoMovieMotionHumanBase.glide> = AutoMovieMotionHumanBase.glide(context, {
      phases,
      on: {
        type: "runner",
        ...route,
        start: "start",
        end: "end",
        strokes: [
          { side: "left", start: "leftPush", end: "rightPush" },
          { side: "right", start: "rightPush", end: "coast" },
        ],
      },
      ...(crouch === undefined ? {} : { crouch }),
  });
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: !glide.success && glide.value !== null
      ? { end: glide.value.end, events: () => [] }
      : phases,
    base: withContactWarnings(glide, clock),
    parts: [],
    ...(glide.success ? { decisive: "leftPush" } : {}),
  });
}
