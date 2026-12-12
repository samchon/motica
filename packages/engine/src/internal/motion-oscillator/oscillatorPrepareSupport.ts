import type { IAutoMovieMotionOscillator } from "@automovie/interface";

import type { AutoMovieEngineMotionOscillator } from "../../motion/AutoMovieEngineMotionOscillator";
import { oscillatorPrepareAdvance } from "./oscillatorPrepareAdvance";

/**
 * Prepare a single critically damped support mode from an arriving velocity.
 */
export function oscillatorPrepareSupport(
  props: AutoMovieEngineMotionOscillator.ISupport,
): AutoMovieEngineMotionOscillator.ISupportResult {
  const { frequency, speed, acceleration, travel } = props;
  const errors: AutoMovieEngineMotionOscillator.ISupportError[] = [];
  if (frequency <= 0) invalid("frequency", "Use a positive frequency in hertz.");
  if (speed < 0) invalid("speed", "Use a nonnegative incoming speed.");
  if (acceleration <= 0) invalid("acceleration", "Use a positive sustained acceleration.");
  if (travel <= 0) invalid("travel", "Use a positive material travel in metres.");
  if (errors.length !== 0) return { success: false, value: null, errors };
  const w: number = 2 * Math.PI * frequency;
  const settledDepth: number = acceleration / w / w;
  const rateScale: number = acceleration / w;
  const excess: number = speed / rateScale - 1;
  // With s = w*t, x/xStatic = 1 + (excess*s - 1)*exp(-s).
  // The derivative vanishes at 1 + 1/excess when there is an overshoot.
  const peak: number = excess <= 0
    ? settledDepth
    : settledDepth * (1 + excess * Math.exp(-1 - 1 / excess));
  if (peak > travel)
    return {
      success: false,
      value: null,
      errors: [{
        domain: "constraint",
        kind: "physics",
        severity: "error",
        cause: "travel",
        path: "$input.travel",
        value: travel,
        expected: `Material travel of at least ${peak} metres.`,
        reason: `The required compression reaches ${peak} metres.`,
        fix: "Increase the available travel or reduce the load or entry speed.",
      }],
    };
  // In units of the static load, the minimum reaction after overshoot is
  // 1 - excess*exp(-3 - 1/excess). Without overshoot it stays compressive.
  if (excess > 0 && excess * Math.exp(-3 - 1 / excess) > 1)
    return {
      success: false,
      value: null,
      errors: [{
        domain: "constraint",
        kind: "physics",
        severity: "error",
        cause: "separation",
        path: "$input.speed",
        value: speed,
        expected: "A support reaction that remains compressive.",
        reason: "The support reaction pulls after its overshoot.",
        fix: "Reduce the entry speed or use a support response that can separate.",
      }],
    };
  const read: (t: number) => IAutoMovieMotionOscillator.IState = oscillatorPrepareAdvance(
    {
      frequency,
      damping: 1,
      state: {
        value: { x: -settledDepth, y: 0, z: 0 },
        rate: { x: speed, y: 0, z: 0 },
      },
    },
  );
  return {
    success: true,
    value: {
      peak,
      settledDepth,
      at: (t: number): AutoMovieEngineMotionOscillator.ISupportSample => {
        if (t === Infinity) return { depth: settledDepth, speed: 0 };
        const state: IAutoMovieMotionOscillator.IState = read(t);
        return { depth: settledDepth + state.value.x, speed: state.rate.x };
      },
    },
  };

  function invalid(key: keyof AutoMovieEngineMotionOscillator.ISupport, fix: string): void {
    errors.push({
      domain: "constraint",
      kind: "range",
      severity: "error",
      cause: "parameter",
      path: `$input.${key}`,
      value: props[key],
      expected: fix,
      reason: `The support's ${key} is outside the admitted range.`,
      fix,
    });
  }
}
