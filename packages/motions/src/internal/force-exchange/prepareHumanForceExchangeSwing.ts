import {
  AutoMovieEngineGravity,
  AutoMovieEngineMath,
  AutoMovieEngineMotionTrajectory,
} from "@automovie/engine";
import type { IAutoMovieIntegrateMotionTrajectory } from "@automovie/interface";

import type { IHumanForceExchangeSwing } from "./IHumanForceExchangeSwing";
import type { IHumanForceExchangeSwingProps } from "./IHumanForceExchangeSwingProps";
import type { IHumanForceExchangeSwingState } from "./IHumanForceExchangeSwingState";
import { prepareHumanForceExchangeSwingAt as prepareAt } from "./prepareHumanForceExchangeSwingAt";
import { prepareHumanForceExchangeSwingRate as prepareRate } from "./prepareHumanForceExchangeSwingRate";

/**
 * A throw's swing over the fulcrum, `I φ'' = M g r sin φ + τ` with `I = I_c
 * + M r²`, integrated once by fourth-order Runge-Kutta at the engine's
 * trajectory step in spans of the pendulum's time scale `sqrt(I / M g r)`,
 * released at the first second `φ` reaches `π / 2`, bisected to the step's
 * square; null when the rate falls to zero before the release after the
 * pull's drive has ended.
 */
export function prepareHumanForceExchangeSwing(props: IHumanForceExchangeSwingProps): IHumanForceExchangeSwing | null {
  const { mass, radius } = props;
  const gravity: number = props.gravity ?? AutoMovieEngineGravity.STANDARD;
  const moment: number = props.inertia + mass * radius * radius;
  const k: number = (mass * gravity * radius) / moment;
  const span: number = 1 / Math.sqrt(k);
  const end: number = props.end ?? 0;
  const rate: ReturnType<typeof prepareRate> = prepareRate(
    k,
    end,
    (props.torque ?? 0) / moment,
  );
  const spans: IAutoMovieIntegrateMotionTrajectory.ITrajectory[] = [];
  let start: readonly number[] = [props.angle, props.rate];
  let t0: number = 0;
  for (;;) {
    const trajectory: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
      AutoMovieEngineMotionTrajectory.integrateMotionTrajectory({
        f: rate,
        x0: start,
        start: t0,
        end: t0 + span,
        h: AutoMovieEngineMotionTrajectory.integrateMotionTrajectoryStep(),
      }).value;
    spans.push(trajectory);
    const ended: readonly number[] = trajectory.at(t0 + span).x;
    if (ended[0]! >= Math.PI / 2) break;
    // While the pull still drives it, a body carried the other way by the
    // momentum it broke with is turned back; with the pull gone, a rate
    // fallen to none is a swing that has stopped.
    if (ended[1]! <= 0 && t0 + span >= end) return null;
    start = ended;
    t0 += span;
  }
  const at: (t: number) => readonly number[] = prepareAt(spans, span);
  const last: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
    spans[spans.length - 1]!;
  const release: number = AutoMovieEngineMath.bracketedBisection(
    (t: number): boolean => at(t)[0]! < Math.PI / 2,
    last.start,
    last.end,
    AutoMovieEngineMotionTrajectory.integrateMotionTrajectoryStep() ** 2,
  );
  return {
    release,
    sample: (t: number): IHumanForceExchangeSwingState => {
      const read: readonly number[] = at(Math.min(release, t));
      return { angle: read[0]!, rate: read[1]! };
    },
  };
}
