import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import type { IHumanStrokeClock } from "./IHumanStrokeClock";
import { admitHumanStrokeClockWindow } from "./admitHumanStrokeClockWindow";

/**
 * The clock a meeting stroke's roles share: `count` equal cycles over the
 * window, each at the nominal amplitude, no draw read. Two partners pumping
 * one joined contact move as one, so neither performer's scatter applies:
 * every role lays the same cycles over the same film window, read through
 * its phases, and the contact stays shared. Refuses as `clock` does.
 */
export function humanStrokeShared(
  props: { count: number; start: number; end: number; envelope?: "flat" | "sine2" },
  context?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
): IAutoMovieResult<IHumanStrokeClock, IAutoMovieMotionError, null> {
  const window: ReturnType<typeof admitHumanStrokeClockWindow> =
    admitHumanStrokeClockWindow(props.count, props.start, props.end, context);
  if (!window.success) return window;
  const start: number = props.start;
  const end: number = props.end;
  const bounds: number[] = [];
  const amplitudes: number[] = [];
  for (let n: number = 0; n < props.count; ++n) {
    bounds.push(start + ((end - start) * n) / props.count);
    amplitudes.push(
      props.envelope === "sine2"
        ? Math.sin((Math.PI * (n + 0.5)) / props.count) ** 2
        : 1,
    );
  }
  bounds.push(end);
  return { success: true, value: { bounds, amplitudes, variations: [] } };
}
