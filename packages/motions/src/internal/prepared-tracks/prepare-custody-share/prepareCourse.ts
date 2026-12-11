import {
  AutoMovieEngineRigidTransform,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedProp,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { uprightHumanPropFrame } from "../../partner-exchange/uprightHumanPropFrame";
import { prepareReadPreparedRotation } from "../../prepared-track-sampling/prepareReadPreparedRotation";
import { prepareReadPreparedVector } from "../../prepared-track-sampling/prepareReadPreparedVector";
import { prepareCustodyFixtureFrame } from "../../prop-custody/prepareCustodyFixtureFrame";
import { isFixedWorldFrameTarget } from "../../reference-frames/isFixedWorldFrameTarget";
import { prepareLiveHumanFrame } from "../../reference-frames/prepareLiveHumanFrame";
import { prepareHumanPropTrack } from "../prepareHumanPropTrack";
import type { IShareCourse } from "./IShareCourse";
import type { IShareHolder } from "./IShareHolder";
import type { IShareKey } from "./IShareKey";

/** Compile each pose as a stop and read it against the independent course frame. */
export function prepareCourse<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IShare<Instant>,
  path: readonly IShareKey[],
  holders: readonly IShareHolder[],
): IAutoMovieResult<IShareCourse, IAutoMovieMotionError, null> {
  const end: number = Math.max(
    ...holders.map((holder: IShareHolder): number => holder.end),
  );
  const frame: IAutoMovieMotionFrameTarget | undefined = isFixedWorldFrameTarget(
    props.frame,
  )
    ? props.frame
    : prepareCustodyFixtureFrame(context, props.frame, end);
  const input: IAutoMovieMotionHumanPreparedInput | undefined =
    frame === undefined
      ? { name: `custody.share:${props.prop}:course`, target: props.frame }
      : undefined;
  // Godot 8bcb7986 (core/math/transform_3d.cpp) composes a local transform
  // by its parent before passing the composed origin and basis on.
  const opened: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> | undefined =
    frame === undefined ? undefined : AutoMovieMotionHumanFrame.prepareAt(context, { target: frame })(0);
  if (opened?.success === false) return opened;
  const fixed: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> | undefined =
    opened === undefined ? undefined : AutoMovieEngineRigidTransform.prepareCompose(opened.value);
  const keys: readonly IShareKey[] = fixed === undefined
    ? path
    : path.map(({ time, pose }: IShareKey): IShareKey => {
        const world: IAutoMovieRigidTransform = fixed(pose);
        return {
          time,
          pose: props.orientation === "upright"
            ? uprightHumanPropFrame(world)
            : world,
        };
      });
  const track: IAutoMovieMotionHumanPreparedProp = prepareHumanPropTrack({
    prop: props.prop,
    start: Math.min(...holders.map(({ start }: IShareHolder): number => start)),
    end,
    ...(input === undefined ? {} : {
      input: input.name,
      ...(props.orientation === "upright" ? { upright: true } : {}),
    }),
    position: keys.map(
      ({ time, pose }: IShareKey): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
        type: "stop",
        time,
        value: pose.position,
      }),
    ),
    rotation: keys.map(
      ({ time, pose }: IShareKey): AutoMovieEngineMotionKeyCurve.IRotationKey => ({
        type: "stop",
        time,
        value: pose.rotation,
      }),
    ),
  });
  const position: (t: number) => IAutoMovieVector3 =
    prepareReadPreparedVector(track.position);
  const rotation: (t: number) => IAutoMovieQuaternion =
    prepareReadPreparedRotation(track.rotation);
  const parent: ReturnType<typeof prepareLiveHumanFrame> | undefined =
    input === undefined ? undefined : prepareLiveHumanFrame(context, input.target);
  const value: IShareCourse = {
    track,
    ...(input === undefined ? {} : { input }),
    at(t: number, posture: IAutoMovieMotionHumanPosture): ReturnType<IShareCourse["at"]> {
      const local: IAutoMovieRigidTransform = { position: position(t), rotation: rotation(t) };
      if (parent === undefined) return { success: true, value: local };
      const placed: ReturnType<typeof parent.at> = parent.at((): IAutoMovieMotionHumanPosture => posture, t);
      if (!placed.success) return placed;
      const world: IAutoMovieRigidTransform =
        AutoMovieEngineRigidTransform.prepareCompose(placed.value)(local);
      return { ...placed, value: track.upright === true ? uprightHumanPropFrame(world) : world };
    },
  };
  return { success: true, value, ...(opened?.warnings === undefined ? {} : { warnings: opened.warnings }) };
}
