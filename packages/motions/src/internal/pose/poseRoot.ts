import {
  AutoMovieEngineMotionKeyCurve,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPose,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { prepareHumanRootTrack } from "../prepared-tracks/prepareHumanRootTrack";
import { IDENTITY } from "./IDENTITY";
import { ZERO_VECTOR } from "./ZERO_VECTOR";
import { preparePoseKeyTimes } from "./timed";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { prepareHumanKeyReader } from "../prepared-tracks/prepareHumanKeyReader";
import type { IHumanRootTrackKeys } from "../prepared-tracks/IHumanRootTrackKeys";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Places the root rigidly along keys, keeping no plant: a body falling,
 * tipping or carried off its feet.
 */
export function poseRoot<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanPose.IRoot<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const clock: ReturnType<typeof preparePoseKeyTimes<Instant>> = preparePoseKeyTimes(props.phases, props.keys);
  if (!clock.success) return humanValidationFailure(context, clock.errors);
  const times: readonly number[] = clock.value;
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const base: IAutoMovieRigidTransform =
    (props.frame ?? "entry") === "entry"
      ? { position: entry.root, rotation: humanPostureHeading(entry) }
      : { position: ZERO_VECTOR, rotation: IDENTITY };
  // The keys in the world, fixed once.
  const placed: readonly IAutoMovieRigidTransform[] = props.keys.map(
    (key: IAutoMovieMotionHumanPose.IRootKey<Instant>): IAutoMovieRigidTransform => ({
      position: AutoMovieEngineVector3.add(
        base.position,
        AutoMovieEngineQuaternion.rotateVector(base.rotation, key.root.position),
      ),
      rotation: AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(base.rotation, key.root.rotation),
      ),
    }),
  );
  // A key's declared velocity, turned from the keys' frame into the world.
  function toWorld(velocity: IAutoMovieVector3): IAutoMovieVector3 {
    return AutoMovieEngineQuaternion.rotateVector(base.rotation, velocity);
  }
  const last: number = times.length - 1;
  const keys: IHumanRootTrackKeys = {
    start: times[0]!,
    end: times[last]!,
    position: placed.map(
      (
        key: IAutoMovieRigidTransform,
        k: number,
      ): AutoMovieEngineMotionKeyCurve.IVectorKey => {
        const velocity: IAutoMovieVector3 | undefined =
          props.keys[k]!.velocity;
        const after: IAutoMovieVector3 | undefined =
          props.keys[k]!.after;
        if (velocity !== undefined)
          return {
            type: "velocity",
            time: times[k]!,
            value: key.position,
            velocity: toWorld(velocity),
            ...(after === undefined ? {} : { after: toWorld(after) }),
          };
        return {
          type: k === 0 || k === last ? "stop" : "pass",
          time: times[k]!,
          value: key.position,
        };
      },
    ),
    rotation: placed.map(
      (
        key: IAutoMovieRigidTransform,
        k: number,
      ): AutoMovieEngineMotionKeyCurve.IRotationKey => ({
        type: k === 0 || k === last ? "stop" : "pass",
        time: times[k]!,
        value: key.rotation,
      }),
    ),
  };
  const position: ReturnType<typeof prepareHumanKeyReader> =
    prepareHumanKeyReader({ type: "vector", keys: keys.position }, context);
  if (!position.success) return position;
  const rotation: ReturnType<typeof prepareHumanKeyReader> =
    prepareHumanKeyReader({ type: "rotation", keys: keys.rotation }, context);
  if (!rotation.success) return withContactWarnings(rotation, position);
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [prepareHumanRootTrack(keys, position.value, rotation.value)],
  });
  return withContactWarnings({ success: true, value }, position, rotation);
}
