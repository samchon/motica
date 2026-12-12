import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePlaceHumanArm } from "../../arm-placement/preparePlaceHumanArm";
import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import type { IEvaluation as IHumanArmTrajectoryModelEvaluation } from "../human-arm-trajectory-model/IEvaluation";
import { prepareReadHumanArmTravelStep } from "../prepareReadHumanArmTravelStep";
import { HUMAN_ARM_TRAJECTORY_SPEED } from "./HUMAN_ARM_TRAJECTORY_SPEED";

/**
 * The timing readings of an arm trajectory's solve (`HumanArmTrajectory`): the
 * frame grid a span is read on where no trajectory gives its own, a laid
 * trajectory's arms as coordinates on a context's waypoints, and the factor a
 * trajectory's span must grow by to keep every speed-bounded probe within the
 * law's own pace (`HumanArmTrajectoryModel.IContext.speed`).
 *
 * The factor a trajectory's span must grow by for every speed-bounded probe to
 * move within the law's own pace: the largest ratio, over each interval and
 * probe, of the probe's speed to the pace there.
 * Parameter c: The context the coordinates are read on.
 * Returns: The reader of the factor, at least 1, from each arm's coordinates at
 * each waypoint and the matching frame-grid evaluation, when already
 * available. A prescribed zero-travel interval cannot be made traversable
 * by slowing it, so that path gives no factor.
 */
export function prepareReadHumanArmPaceSlower(
  c: Pick<
    IHumanArmTrajectoryModelContext,
    "n" | "times" | "frames" | "setups" | "speed"
  >,
): (
  x: readonly (readonly number[])[][],
  placed?: IHumanArmTrajectoryModelEvaluation["placed"],
) => number | undefined {
  if (c.n < 2) return (): number => 1;
  const limits: number[] = Array.from(
    { length: c.n - 1 },
    (_: unknown, k: number): number =>
      c.speed((c.times[k]! + c.times[k + 1]!) / 2) *
      (c.times[k + 1]! - c.times[k]!),
  );
  const arms = c.setups.map((setup, a) => {
    const place = preparePlaceHumanArm(setup, false);
    const frames: readonly IAutoMovieMotionHumanArmGeometry.IFrame[] =
      c.frames[a]!;
    return {
      place: frames.map((frame) => place(frame)),
      // The arm's own travel, against its base (`readHumanArmTravelStep`):
      // slowing the action slows nothing a carrier does.
      travel: limits.map((_: number, k: number) =>
        prepareReadHumanArmTravelStep(frames[k]!, frames[k + 1]!),
      ),
    };
  });
  return (
    x: readonly (readonly number[])[][],
    placed?: IHumanArmTrajectoryModelEvaluation["placed"],
  ): number | undefined => {
    let most: number = 1;
    for (let a: number = 0; a < x.length; ++a) {
      const arm: readonly (readonly number[])[] = x[a]!;
      const { place, travel } = arms[a]!;
      const known = placed?.[a];
      let now: IAutoMovieMotionHumanArmGeometry.IPlaced =
        known?.[0] ?? place[0]!(arm[0]!);
      for (let k: number = 0; k < limits.length; ++k) {
        const next: IAutoMovieMotionHumanArmGeometry.IPlaced =
          known?.[k + 1] ?? place[k + 1]!(arm[k + 1]!);
        for (const p of HUMAN_ARM_TRAJECTORY_SPEED) {
          const d: IAutoMovieVector3 = travel[k]!(
            now.probes[p]![0],
            next.probes[p]![0],
          );
          const length: number = AutoMovieEngineVector3.length(d);
          if (length <= 0) continue;
          const allowed: number = limits[k]!;
          if (allowed <= 0) return undefined;
          const factor: number = length / allowed;
          // An overflowed scale cannot furnish a finite motion clock.
          if (!Number.isFinite(factor)) return undefined;
          most = Math.max(most, factor);
        }
        now = next;
      }
    }
    return most;
  };
}
