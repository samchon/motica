import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionSuspension,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineKeyframeSearch } from "../../math/AutoMovieEngineKeyframeSearch";
import type { IState as IDampedOscillatorState } from "../secondary-motion/damped-oscillator/IState";
import type { IAdvance } from "./IAdvance";
import type { ILine } from "./ILine";
import type { IMode } from "./IMode";
import type { IPrepareAdvance } from "./IPrepareAdvance";
import type { ISample as ISampleInternal } from "./ISample";
import { SUSPENSION_STEP } from "./SUSPENSION_STEP";
import { prepareAdvance } from "./prepareAdvance";
import { prepareBody } from "./prepareBody";
import { prepareHold } from "./prepareHold";
import { prepareMode } from "./prepareMode";
import { prepareSample } from "./prepareSample";
import { refuse } from "./refuse";
import { scalar } from "./scalar";

/**
 * Prepare the response to chassis-local acceleration in metres per second squared.
 */
export function suspensionPrepare(
  props: IAutoMovieMotionSuspension.IProps,
): IAutoMovieMotionSuspension.IResult {
  const { start, end } = props;
  const step: number = props.step ?? SUSPENSION_STEP;
  const errors: IAutoMovieConstraintError[] = [];
  if (end < start)
    errors.push(refuse("end", end, `seconds at or after ${start}`, `the interval ends at ${end} s before it starts at ${start} s`));
  if (step <= 0)
    errors.push(refuse("step", step, "positive knot seconds", `the knot step ${step} s is not positive`));
  for (const mode of ["pitch", "roll", "heave"] as const) {
    const { frequency, damping } = props[mode];
    if (frequency <= 0)
      errors.push(refuse(`${mode}.frequency`, frequency, "a positive frequency in Hz", `the ${mode} frequency ${frequency} Hz is not positive`));
    if (damping < 0)
      errors.push(refuse(`${mode}.damping`, damping, "a nonnegative damping ratio", `the ${mode} damping ratio ${damping} is negative`));
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  const modes: readonly IMode[] = [
    prepareMode(
      props.pitch,
      (a: IAutoMovieVector3): number => a.z,
      -props.pitch.gradient,
    ),
    prepareMode(
      props.roll,
      (a: IAutoMovieVector3): number => a.x,
      props.roll.gradient,
    ),
    prepareMode(props.heave, (a: IAutoMovieVector3): number => a.y),
  ];
  const body: ReturnType<typeof prepareBody> = prepareBody();
  if (start === end) {
    const acceleration: IAutoMovieVector3 = props.acceleration(start);
    const [pitch, roll, heave] = modes.map(
      (mode: IMode): number => mode.drive(acceleration) / mode.squared,
    );
    return {
      success: true,
      value: { sample: prepareHold(body(pitch!, roll!, heave!)) },
    };
  }
  const advances: IPrepareAdvance[] = modes.map(
    (mode: IMode): IPrepareAdvance => prepareAdvance(mode.omega, mode.damping),
  );

  const knots: number[] = [start, end];
  for (let k: number = 1; start + k * step < end; ++k)
    knots.push(start + k * step);
  for (const time of props.breaks ?? [])
    if (time > start && time < end) knots.push(time);
  knots.sort((a: number, b: number): number => a - b);
  const times: number[] = knots.filter(
    (time: number, i: number): boolean => i === 0 || time !== knots[i - 1],
  );

  function driveLine(time: number, duration: number): ILine[] {
    const early: IAutoMovieVector3 = props.acceleration(time + duration / 4);
    const late: IAutoMovieVector3 = props.acceleration(
      time + (3 * duration) / 4,
    );
    return modes.map((mode: IMode): ILine => {
      const a: number = mode.drive(early);
      const b: number = mode.drive(late);
      const slope: number = (b - a) / (duration / 2);
      return { start: a - (slope * duration) / 4, slope };
    });
  }
  let duration: number = times[1]! - start;
  let line: readonly ILine[] = driveLine(start, duration);
  let state: readonly IDampedOscillatorState[] = modes.map(
    (mode: IMode, index: number): IDampedOscillatorState =>
      scalar(line[index]!.start / mode.squared, 0),
  );
  const opening: () => IAutoMovieMotionSuspension.ISample = prepareHold(
    body(state[0]!.value.x, state[1]!.value.x, state[2]!.value.x),
  );
  const intervals: ISampleInternal[] = [];
  for (let i: number = 0; i + 1 < times.length; ++i) {
    if (i !== 0) {
      duration = times[i + 1]! - times[i]!;
      line = driveLine(times[i]!, duration);
    }
    const interval: readonly IAdvance[] = advances.map(
      (advance: IPrepareAdvance, j: number): IAdvance =>
        advance(state[j]!, line[j]!),
    );
    intervals.push(prepareSample(body, interval));
    state = interval.map(
      (advance: IAdvance): IDampedOscillatorState => advance(duration),
    );
  }
  const settling: readonly IAdvance[] = advances.map(
    (advance: IPrepareAdvance, j: number): IAdvance =>
      advance(state[j]!, {
        start: line[j]!.start + line[j]!.slope * duration,
        slope: 0,
      }),
  );
  const after: ISampleInternal = prepareSample(body, settling);
  const locate: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareSegment(
      times.length,
      (index: number): number => times[index]!,
      "next",
    );
  return {
    success: true,
    value: {
      sample: (t: number): IAutoMovieMotionSuspension.ISample => {
        if (t <= start) return opening();
        if (t >= end) return after(t - end);
        const index: number = locate(t);
        return intervals[index]!(t - times[index]!);
      },
    },
  };
}
