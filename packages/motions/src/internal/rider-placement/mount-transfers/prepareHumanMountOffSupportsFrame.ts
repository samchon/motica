import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineMotionTrajectory,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanMountOffSupportsFrame } from "./IHumanMountOffSupportsFrame";
import type { HumanMountOffSupportsRead } from "./HumanMountOffSupportsRead";
import { HUMAN_MOUNT_OFF_SUPPORTS_STILL } from "./prepareHumanMountOffSupportsFrame-operations/HUMAN_MOUNT_OFF_SUPPORTS_STILL";

/**
 * Keep a displayed pose in the material's coordinates until release. The
 * actual release is prepared once, so a free pose never reads the carrier.
 */
export function prepareHumanMountOffSupportsFrame(
  read: HumanMountOffSupportsRead,
  start: number,
  release: number,
  world: IAutoMovieRigidTransform,
  fixed: boolean = false,
): IAutoMovieResult<IHumanMountOffSupportsFrame, IAutoMovieMotionError, null> {
  if (fixed || release <= 0)
    return {
      success: true,
      value: {
        end: world,
        velocity: HUMAN_MOUNT_OFF_SUPPORTS_STILL,
        spin: HUMAN_MOUNT_OFF_SUPPORTS_STILL,
        at: (): ReturnType<HumanMountOffSupportsRead> => ({ success: true, value: world }),
      },
    };
  const warnings: IAutoMovieMotionError[] = [];
  function measure(t: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
    const frame: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, IAutoMovieRigidTransform | null> =
      read(start + t);
    warnings.push(...(frame.warnings ?? []));
    if (!frame.success) return { ...frame, value: null, warnings };
    return { success: true, value: frame.value };
  }
  const opening: ReturnType<typeof measure> = measure(0);
  if (!opening.success) return opening;
  const local: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareRelative(opening.value)(world);
  function placed(t: number): ReturnType<typeof measure> {
    if (t <= 0) return { success: true, value: world };
    const current: ReturnType<typeof measure> = measure(t);
    return current.success
      ? { success: true, value: AutoMovieEngineRigidTransform.prepareCompose(current.value)(local) }
      : current;
  }
  const terminal: ReturnType<typeof placed> = placed(release);
  if (!terminal.success) return terminal;
  const end: IAutoMovieRigidTransform = terminal.value;
  // The same left-sided derivative as motion entry, using only the named
  // material while it still bore the body. No request crosses release.
  const h: number = Math.min(
    AutoMovieEngineMotionTrajectory.integrateMotionTrajectoryStep(),
    release / 2,
  );
  const nearKey: ReturnType<typeof placed> = placed(release - h);
  if (!nearKey.success) return nearKey;
  const farKey: ReturnType<typeof placed> = placed(release - 2 * h);
  if (!farKey.success) return farKey;
  const near: IAutoMovieRigidTransform = nearKey.value;
  const far: IAutoMovieRigidTransform = farKey.value;
  function rate(
    a: IAutoMovieVector3,
    b: IAutoMovieVector3,
  ): IAutoMovieVector3 {
    return AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.subtract(AutoMovieEngineVector3.scale(a, 4), b),
      1 / (2 * h),
    );
  }
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    end.rotation,
  );
  function delta(other: IAutoMovieRigidTransform): IAutoMovieVector3 {
    return AutoMovieEngineVector3.scale(
      AutoMovieEngineMotionSampling.samplePoseVelocityRotationVector(
        AutoMovieEngineQuaternion.multiply(other.rotation, inverse),
      ),
      -1,
    );
  }
  const velocity: IAutoMovieVector3 = rate(
    AutoMovieEngineVector3.subtract(end.position, near.position),
    AutoMovieEngineVector3.subtract(end.position, far.position),
  );
  const value: IHumanMountOffSupportsFrame = {
    end,
    velocity,
    spin: rate(delta(near), delta(far)),
    at(t: number): ReturnType<HumanMountOffSupportsRead> {
      if (t >= release) return { success: true, value: end };
      if (t <= 0) return { success: true, value: world };
      const current: ReturnType<HumanMountOffSupportsRead> = read(start + t);
      if (current.value === null) return current;
      return {
        ...current,
        value: AutoMovieEngineRigidTransform.prepareCompose(current.value)(local),
      };
    },
  };
  return { success: true, value, warnings };
}
