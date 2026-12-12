import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineMotionTrajectory,
} from "@automovie/engine";
import type {
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieResult,
  IAutoMovieTrajectoryIntegrationError,
} from "@automovie/interface";

import type { IDescent } from "./IDescent";
import type { IState } from "./IState";

/** Integrate changing drag or a velocity that is off the vertical. */
export function prepareDragInterval(
  launch: IState,
  end: number,
  drag: (t: number) => number,
): IAutoMovieResult<IDescent, IAutoMovieTrajectoryIntegrationError> {
  const { x, y, z } = launch.velocity;
  const integrated: IAutoMovieResult<IAutoMovieIntegrateMotionTrajectory.ITrajectory, IAutoMovieTrajectoryIntegrationError> =
    AutoMovieEngineMotionTrajectory.integrateMotionTrajectory({
      start: 0,
      end,
      x0: [0, 0, 0, x, y, z],
      tolerance: {
        relative: 0,
        absolute: AutoMovieEngineFilmTolerance.REFINEMENT / 100,
      },
      f: (t: number, state: readonly number[]): IAutoMovieIntegrateMotionTrajectory.IRate => {
        const vx: number = state[3]!;
        const vy: number = state[4]!;
        const vz: number = state[5]!;
        const scale: number = drag(t) * Math.hypot(vx, vy, vz);
        return {
          dx: [
            vx,
            vy,
            vz,
            -scale * vx,
            -AutoMovieEngineGravity.STANDARD - scale * vy,
            -scale * vz,
          ],
        };
      },
    });
  const trajectory: IAutoMovieIntegrateMotionTrajectory.ITrajectory = integrated.value;
  return { ...integrated, value: { end: trajectory.end, at } };

  function at(t: number): IState {
    const a: readonly number[] = trajectory.at(t).x;
    return {
      position: {
        x: launch.position.x + a[0]!,
        y: launch.position.y + a[1]!,
        z: launch.position.z + a[2]!,
      },
      velocity: { x: a[3]!, y: a[4]!, z: a[5]! },
    };
  }
}
