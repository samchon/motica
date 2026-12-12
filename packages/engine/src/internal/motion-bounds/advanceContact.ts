import type { IAutoMovieMotionInterval } from "@automovie/interface";

import type { AutoMovieEngineMotionBound } from "../../geometry/AutoMovieEngineMotionBound";
import type { Hit } from "./Hit";
import type { IRoundState } from "./IRoundState";
import type { Result } from "./Result";
import type { Scalar } from "./Scalar";
import { gap } from "./gap";
import { unresolved } from "./unresolved";

/** Advance covered samples under the FCL travel inequality. */
export function advanceContact(
  travel: AutoMovieEngineMotionBound.IPrepared | undefined,
  read: (t: number) => IRoundState | undefined,
  hit: (
    t: number,
    state: IRoundState,
    contact: Hit["contact"],
    bracket: IAutoMovieMotionInterval,
  ) => Result,
  initial: IRoundState,
  radius: Scalar,
  radiusSquare: Scalar,
  start: number,
  end: number,
): Result {
  if (start === end) return { success: true, value: { type: "clear" } };
  const interval: IAutoMovieMotionInterval = { start, end };
  if (travel === undefined) return unresolved(interval, "resolution");
  const window = travel.prepareWindow(interval);
  if (!window.success) return unresolved(interval, "coverage");
  let t: number = start;
  let state: IRoundState = initial;
  for (let evaluations: number = 1; ; ++evaluations) {
    if (state.sign === 0) return hit(t, state, "touch", { start: t, end: t });
    if (window.value.speed === 0) return { success: true, value: { type: "clear" } };
    const lower: number = gap(state, radius, radiusSquare)[0];
    if (lower <= 0) return unresolved({ start: t, end }, "resolution");
    const step: number | undefined = window.value.advance(t, lower);
    if (step === Infinity || step === end)
      return { success: true, value: { type: "clear" } };
    if (step === undefined) return unresolved({ start: t, end }, "resolution");
    if (evaluations === 64) return unresolved({ start: step, end }, "budget");
    const following: IRoundState | undefined = read(step);
    if (following === undefined || following.sign < 0)
      return unresolved({ start: t, end }, "resolution");
    t = step;
    state = following;
  }
}
