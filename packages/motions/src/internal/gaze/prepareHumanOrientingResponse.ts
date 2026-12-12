import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLook,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanVariation,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieMotionHumanLook } from "../../authoring/AutoMovieMotionHumanLook";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareMeasureHumanGaze as prepareMeasure } from "./prepareMeasureHumanGaze";

/** Bind reaction, turn and seeded dwell to the orienting clock. */
export function prepareHumanOrientingResponse(
  context: IAutoMovieMotionHumanActionContext,
  props: AutoMovieMotionHumanLook.IOrienting,
): IAutoMovieResult<AutoMovieMotionHumanLook.IOriented, IAutoMovieMotionError, null> {
  const { cue, duration, field, hold, recruit, target }: AutoMovieMotionHumanLook.IOrienting = props;
  const measured: ReturnType<ReturnType<typeof prepareMeasure>> = prepareMeasure(context, {
    target,
    ...(recruit === undefined ? {} : { recruit }),
    ...(cue === undefined ? {} : { cue }),
  })(0);
  if (!measured.success) return measured;
  const shift: IAutoMovieMotionHumanLook.IMeasured = measured.value;
  if (cue === undefined && field !== undefined) {
    const yaw: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("yaw", shift.yaw, {
      kind: "range", minimum: -field === -Infinity ? null : -field, maximum: field === Infinity ? null : field, unit: "degrees",
    });
    if (!yaw.success) return withContactWarnings(yaw, measured);
  }
  const reacted: IAutoMovieMotionHumanVariation.IReacted | undefined =
    cue === undefined
      ? undefined
      : AutoMovieMotionHumanVariation.reaction(context, {
          sense: cue === "signal" ? "heard" : "seen",
          stimulus: "look.cue",
        });
  const held: IAutoMovieMotionHumanVariation.IQuantified | undefined =
    duration === undefined
      ? AutoMovieMotionHumanVariation.quantity(context, { range: hold })
      : undefined;
  const delay: number = reacted?.delay ?? 0;
  const settle: number = Math.max(shift.eyes, shift.head, shift.trunk);
  let reaction: IAutoMovieMotionHumanPhases.IFittedDuration | undefined;
  if (duration !== undefined) {
    const seconds: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("duration", duration, {
      kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
    });
    if (!seconds.success) return withContactWarnings(seconds, measured);
    reaction = AutoMovieMotionHumanPhases.fit(seconds.value, delay);
  }
  const turn: IAutoMovieMotionHumanPhases.IFittedDuration | undefined =
    reaction === undefined
      ? undefined
      : AutoMovieMotionHumanPhases.fit(reaction.remaining, settle);
  type Name = "react" | "turn" | "track";
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Name>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "react",
          length: reaction?.opening ?? delay,
          still: true,
          event: false,
        },
        {
          name: "turn",
          length: turn?.opening ?? settle,
          fixed: true,
          event: false,
        },
        {
          name: "track",
          length: turn?.remaining ?? held!.value,
          still: true,
          event: false,
        },
      ],
    });
  if (!clock.success) return withContactWarnings(clock, measured);
  const value: AutoMovieMotionHumanLook.IOriented = {
    phases: clock.value,
    timing: prepareHumanPart({
      variations: [
        ...(reacted?.uses ?? []),
        ...(held === undefined ? [] : [held.use]),
      ],
    }),
  };
  return withContactWarnings({ ...clock, value }, measured);
}
