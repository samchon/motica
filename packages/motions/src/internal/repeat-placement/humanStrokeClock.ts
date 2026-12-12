import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanVariation,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { AMPLITUDE } from "./AMPLITUDE";
import type { IHumanStrokeClock } from "./IHumanStrokeClock";
import { PERIOD } from "./PERIOD";
import { admitHumanStrokeClockWindow } from "./admitHumanStrokeClockWindow";

/*
 * A repeated stroke, the one generator behind `AutoMovieMotionHumanRepeat.of`
 * and `AutoMovieMotionHumanReach`'s stroke stage (G28): the cycles' clock, the
 * out-and-back share each cycle swings by, the cycles' varied amplitudes and
 * periods, the decisive instants, and, for an arm, the limb goal at a second.
 *
 * The window [start, end] is split into `count` cycles whose periods vary by
 * the performer (each read through `AutoMovieMotionHumanVariation.quantity`
 * with the cycle as its own key) and are scaled to fill the window exactly.
 * Each cycle swings out and back by the minimum-jerk share (Flash and Hogan
 * 1985) of each half, so the stroke rests at every turn and every cycle's
 * ends, and a cycle's amplitude, which changes only where the swing is zero,
 * adds no step. The amplitude is the envelope times the performer's
 * cycle-to-cycle scatter, which only shortens a stroke (Bril et al. 2010:
 * 12 % for a novice, 3 % for an elite), so the nominal stroke bounds every
 * varied one and a refusal judged on it never depends on the seed.
 */

/**
 * The cycles' clock over a window. Refuses with `parameter` (axis `count`)
 * for a count that is not a positive whole number, and (axis `until`) for a
 * window that does not move forward.
 */
export function humanStrokeClock(
  context: IAutoMovieMotionHumanActionContext,
  props: {
    count: number;
    start: number;
    end: number;
    envelope?: "flat" | "sine2";
  },
): IAutoMovieResult<IHumanStrokeClock, IAutoMovieMotionError, null> {
  const window: ReturnType<typeof admitHumanStrokeClockWindow> =
    admitHumanStrokeClockWindow(props.count, props.start, props.end, context);
  if (!window.success) return window;
  const variations: IAutoMovieMotionHumanVariation.IUse[] = [];
  const periods: number[] = [];
  const amplitudes: number[] = [];
  for (let n: number = 0; n < props.count; ++n) {
    const period: IAutoMovieMotionHumanVariation.IQuantified =
      AutoMovieMotionHumanVariation.quantity(context, {
        range: { ...PERIOD, key: `${PERIOD.key}.${n}` },
      });
    const amplitude: IAutoMovieMotionHumanVariation.IQuantified =
      AutoMovieMotionHumanVariation.quantity(context, {
        range: { ...AMPLITUDE, key: `${AMPLITUDE.key}.${n}` },
      });
    variations.push(period.use, amplitude.use);
    periods.push(period.value);
    // Folded about the nominal stroke: the scatter only shortens it.
    const scattered: number = 1 - Math.abs(amplitude.value - 1);
    const envelope: number =
      props.envelope === "sine2"
        ? Math.sin((Math.PI * (n + 0.5)) / props.count) ** 2
        : 1;
    amplitudes.push(envelope * scattered);
  }
  const total: number = periods.reduce((a: number, b: number) => a + b, 0);
  const bounds: number[] = [props.start];
  let elapsed: number = 0;
  periods.forEach((period: number, n: number): void => {
    elapsed += period;
    bounds.push(
      n === props.count - 1
        ? props.end
        : props.start + ((props.end - props.start) * elapsed) / total,
    );
  });
  return { success: true, value: { bounds, amplitudes, variations } };
}
