import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanStep,
} from "@automovie/interface";

import { humanFrameForward } from "../floor-support/crawl/humanFrameForward";
import { HUMAN_FOOT_BEARING } from "../foot-support/HUMAN_FOOT_BEARING";
import { prepareHumanFootSwingTiming } from "../foot-support/prepareHumanFootSwingTiming";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { prepareMotionIntervalLinear } from "../phase-clock/prepareMotionIntervalLinear";
import { admitStepGround } from "../prepared-tracks/prepare-step-footwork/admitStepGround";
import { prepare as prepareStepFootworkPrepare } from "../prepared-tracks/prepare-step-footwork/prepare";
import { prepareStrikingAdvanceStance } from "../striking-travel/prepareStrikingAdvanceStance";

/**
 * Carry and lower the pelvis as in StrikingAdvance.ts (eb9a001ca), with the
 * lead sole travelling only after it clears the bearing height.
 */
export function prepareStepLunge<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  { phases, side, travel, start, time, back }: IAutoMovieMotionHumanStep.ILunge<Instant>,
): ReturnType<typeof prepareStepFootworkPrepare> {
  const ground = admitStepGround(context);
  if (!ground.success) return ground;
  const distance = admitHumanNumericRange("travel", travel, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "m",
  });
  if (!distance.success) return distance;
  const clock = readHumanValidation(context, () => ({
    liftAt: phases.time(start), land: phases.time(time),
  }));
  if (!clock.success) return clock;
  const { liftAt, land } = clock.value;
  const landing = admitHumanNumericRange("time", land, {
    kind: "range", minimum: liftAt, maximum: null, open: "minimum", unit: "s",
  });
  if (!landing.success) return landing;
  const out: (t: number) => number = phases.linear(start, time);
  const events: IAutoMovieMotionEvent[] = [
    { name: start, time: liftAt },
    { name: time, time: land },
  ];
  const required: number[] = [0, liftAt, land];
  const swings: { start: number; end: number }[] = [
    { start: liftAt, end: land },
  ];
  let recover: ((t: number) => IAutoMovieMotionHumanPosture) | undefined;
  if (back !== undefined) {
    const reading = readHumanValidation(context, () => phases.time(back));
    if (!reading.success) return reading;
    const returned: number = reading.value;
    const retreat = admitHumanNumericRange("back", returned, {
      kind: "range", minimum: land, maximum: null, open: "minimum", unit: "s",
    });
    if (!retreat.success) return retreat;
    const returnLift: number = Math.max(land, returned - (land - liftAt));
    const returning: (t: number) => number = prepareMotionIntervalLinear(
      returnLift,
      returned,
    );
    recover = (t) =>
      t <= returnLift
        ? landed
        : t >= returned
          ? entered
          : moving(returning(t), true);
    required.push(returnLift, returned);
    swings.push({ start: returnLift, end: returned });
    events.push({ name: back, time: returned });
  }
  required.push(phases.end);
  const stand: ReturnType<typeof prepareStrikingAdvanceStance> =
    prepareStrikingAdvanceStance(
      context,
      side,
      humanFrameForward(context.entry.posture.yaw),
    );
  const entered: IAutoMovieMotionHumanPosture = stand(0, null);
  const landed: IAutoMovieMotionHumanPosture = stand(travel, null);
  const timing: ReturnType<typeof prepareHumanFootSwingTiming> = prepareHumanFootSwingTiming(
    0.02 * context.body.measure.stature,
    HUMAN_FOOT_BEARING,
  );
  function moving(ratio: number, returning: boolean): IAutoMovieMotionHumanPosture {
    const { travel: share, lift } = timing(ratio);
    return stand(travel * (returning ? 1 - share : share), lift);
  }
  return prepareStepFootworkPrepare(context, {
    end: phases.end,
    required,
    side,
    axis: "travel",
    value: travel,
    events,
    swings,
    read: (t: number): IAutoMovieMotionHumanPosture =>
      t <= liftAt
        ? entered
        : t < land
          ? moving(out(t), false)
          : (recover?.(t) ?? landed),
  });
}
