import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedProp,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { humanPostureHeading } from "../../body-kinematics/humanPostureHeading";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { prepareReadPreparedRotation } from "../../prepared-track-sampling/prepareReadPreparedRotation";
import { prepareReadPreparedVector } from "../../prepared-track-sampling/prepareReadPreparedVector";
import { prepareCustodyFixtureFrame } from "../../prop-custody/prepareCustodyFixtureFrame";
import { prepareHumanPropTrack } from "../prepareHumanPropTrack";
import type { ICourseKey } from "./ICourseKey";
import type { ICourseSetup } from "./ICourseSetup";
import type { IPushCourse } from "./IPushCourse";

/** Prepare the curves and the frame used to fit the grips at their keys. */
export function prepareCourse<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IPush<Instant>,
  setup: ICourseSetup,
): IAutoMovieResult<IPushCourse, IAutoMovieMotionError, null> {
  const { start, end, entry, beneath }: ICourseSetup = setup;
  const target: IAutoMovieMotionFrameTarget | undefined =
    props.path === undefined
      ? { type: "root" }
      : (prepareCustodyFixtureFrame(context, props.frame, end) ?? props.frame);
  const input: IAutoMovieMotionHumanPreparedInput | undefined =
    target === undefined
      ? undefined
      : { name: `custody.push:${props.carrier}:course`, target };
  const parent: IPushCourse["at"] | undefined =
    props.path !== undefined && target !== undefined
      ? AutoMovieMotionHumanFrame.prepareAt(context, { target })
      : undefined;
  function root(posture: IAutoMovieMotionHumanPosture): IAutoMovieRigidTransform {
    return { position: posture.root, rotation: humanPostureHeading(posture) };
  }
  const explicit: readonly ICourseKey[] | undefined = props.path?.map(
    ({ time, pose }: IAutoMovieMotionHumanCustody.IKey<Instant>): ICourseKey => ({
      time: props.phases.time(time),
      pose,
    }),
  );
  if (explicit?.length === 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "path",
      value: 0,
      reason: "the carrier's path names no pose",
      fix: "give a path pose or omit the path to carry the entry offset",
    }, context.offset + start);
  if (explicit !== undefined) {
    for (const [index, { time }] of explicit.entries())
      if (
        time < start ||
        time > end ||
        (index > 0 && time <= explicit[index - 1]!.time)
      )
        return refuseHumanMotion({
          kind: "parameter",
          axis: `path[${index}].time`,
          value: time,
          reason: "path keys must increase inside the carrier's travel window",
          fix: "order the keys between start and end, with one key per instant",
        }, context.offset + time);
  }
  const arrived: ReturnType<NonNullable<typeof beneath>> | undefined =
    explicit === undefined ? beneath!(start) : undefined;
  if (arrived?.success === false) return arrived;
  const opening: ReturnType<IPushCourse["at"]> | undefined =
    arrived === undefined ? parent?.(start) : { ...arrived, value: root(arrived.value) };
  if (opening?.success === false) return opening;
  const localEntry: IAutoMovieRigidTransform =
    opening === undefined
      ? entry
      : AutoMovieEngineRigidTransform.prepareRelative(opening.value)(entry);
  if (explicit !== undefined) {
    const first: IAutoMovieRigidTransform = explicit[0]!.pose;
    if (
      AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(first.position, localEntry.position),
      ) > AutoMovieEngineFilmTolerance.SITE ||
      AutoMovieEngineQuaternion.angle(first.rotation, localEntry.rotation) >
        (AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI) / 180
    )
      return withContactWarnings(refuseHumanMotion({
        kind: "parameter",
        axis: "path[0].pose",
        value: first,
        reason: "the carrier's first path pose would jump from its entry placement",
        fix: "start the path at the carrier's entry placement",
      }, context.offset + start), opening);
  }
  const keys: readonly ICourseKey[] =
    explicit ?? [{ time: start, pose: localEntry }];
  const track: IAutoMovieMotionHumanPreparedProp = prepareHumanPropTrack({
    prop: props.carrier,
    start,
    end,
    ...(input === undefined ? {} : { input: input.name }),
    position: keys.map(
      (
        { time, pose }: ICourseKey,
        index: number,
      ): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
        time,
        type: index === 0 || index === keys.length - 1 ? "stop" : "pass",
        value: pose.position,
      }),
    ),
    rotation: keys.map(
      (
        { time, pose }: ICourseKey,
        index: number,
      ): AutoMovieEngineMotionKeyCurve.IRotationKey => ({
        time,
        type: index === 0 || index === keys.length - 1 ? "stop" : "pass",
        value: pose.rotation,
      }),
    ),
  });
  const position: (t: number) => IAutoMovieVector3 = prepareReadPreparedVector(
    track.position,
  );
  const rotation: (t: number) => IAutoMovieQuaternion =
    prepareReadPreparedRotation(track.rotation);
  const times: readonly number[] = [
    start,
    ...keys
      .map(({ time }: ICourseKey): number => time)
      .filter((time: number): boolean => start < time && time < end),
    end,
  ];
  const value: IPushCourse = {
    track,
    times,
    ...(input === undefined ? {} : { input }),
    ...(arrived === undefined ? {} : { opening: arrived.value }),
    at: (t: number, posture?: IAutoMovieMotionHumanPosture): ReturnType<IPushCourse["at"]> => {
      const pose: IAutoMovieRigidTransform = {
        position: position(t),
        rotation: rotation(t),
      };
      if (explicit === undefined) {
        const at: ReturnType<NonNullable<typeof beneath>> = posture === undefined
          ? beneath!(t) : { success: true, value: posture };
        if (!at.success) return at;
        const anchor: IAutoMovieRigidTransform = t === start ? opening!.value! : root(at.value);
        return { ...at, value: AutoMovieEngineRigidTransform.prepareCompose(anchor)(pose) };
      }
      if (parent === undefined) return { success: true, value: pose };
      const frame: ReturnType<typeof parent> = t === start
        ? { success: true, value: opening!.value! }
        : parent(t);
      if (!frame.success) return frame;
      return { ...frame, value: AutoMovieEngineRigidTransform.prepareCompose(frame.value)(pose) };
    },
  };
  return withContactWarnings({ success: true, value }, opening);
}
