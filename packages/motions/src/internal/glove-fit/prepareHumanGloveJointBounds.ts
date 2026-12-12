import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineSwingTwistRange,
} from "@automovie/engine";
import type {
  IAutoMovieJointPose,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieSwingTwistRange,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareTravelHumanCurve } from "../prepared-motion-travel/prepareTravelHumanCurve";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import { degrees } from "./prepare-human-glove-joint-bounds/degrees";
import { prepareRadiusAround } from "./prepare-human-glove-joint-bounds/prepareRadiusAround";
import { within } from "./prepare-human-glove-joint-bounds/within";

/**
 * Check that display's ROM projection keeps the prepared glove's joint curves.
 *
 * The caller supplies stops, so each coordinate is monotone on a curve cell.
 * In a swing-twist joint an SO(3) travel ball bounds the moving swing direction.
 * The twist comes from the quaternion projected onto its twist axis and scalar
 * component (the same decomposition as the engine's ROM clamp). A ball on
 * that two-dimensional projection bounds the change of its polar angle.
 */
export function prepareHumanGloveJointBounds(
  body: IAutoMovieMotionHumanBody,
  tracks: readonly IAutoMovieMotionHumanPreparedJoint[],
): (start: number, end: number) => boolean {
  const checks = tracks.map(({ bone, angles }) => {
    const own = body.bones[AutoMovieEngineBoneIndex[bone]]!;
    const constraint = AutoMovieEngineKinematics.getConstraint(
      bone,
      own.constraint,
    );
    const read = prepareReadPreparedVector(angles);
    const travel = prepareTravelHumanCurve(angles);
    function keeps({ x, y, z }: IAutoMovieVector3): boolean {
      const joint: IAutoMovieJointPose = body.projection.values(bone, x, y, z);
      return (joint.flexion ?? 0) === x &&
        (joint.abduction ?? 0) === y && (joint.twist ?? 0) === z;
    }
    const limits = constraint?.swingTwist;
    if (constraint === null || limits === undefined || limits === null)
      return (start: number, end: number): boolean => {
        const a: IAutoMovieVector3 = read(start);
        const b: IAutoMovieVector3 = read(end);
        if (a.x === b.x && a.y === b.y && a.z === b.z) return keeps(a);
        if ((constraint?.abductionFlexed ?? null) !== null ||
            (constraint?.twistFlexed ?? null) !== null) return false;
        const cap: number | null | undefined = constraint?.swingDeg;
        for (const x of [a.x, b.x])
          for (const y of [a.y, b.y])
            for (const z of [a.z, b.z]) {
              if (cap !== undefined && cap !== null &&
                  (Math.abs(x) > 180 || Math.abs(y) > 180)) return false;
              if (!keeps({ x, y, z })) return false;
            }
        return true;
      };
    const axes = AutoMovieEngineSwingTwistRange.fromAxes(
      bone,
      body.poseResolution.jointAxes[bone],
    );
    if (axes === undefined) return (): boolean => false;
    const frame = AutoMovieEngineSwingTwistRange.prepare(bone, axes, constraint);
    const swing = AutoMovieEngineSwingTwistRange.prepareRead(frame);
    const radius = prepareRadiusAround(frame);
    const alias = AutoMovieEngineMath.prepareNearestAngleAlias(limits.twist);
    return (start: number, end: number): boolean => {
      const first: IAutoMovieVector3 = read(start);
      if (!keeps(first) || !keeps(read(end))) return false;
      const change: number = (Math.sqrt(3) * travel(start, end) * Math.PI) / 180;
      if (change === 0) return true;
      const reading: IAutoMovieSwingTwistRange.IReading = swing(
        body.poseResolution.joint({
          bone, flexion: first.x, abduction: first.y, twist: first.z,
        }),
      );
      const polar: number = (reading.swing * Math.PI) / 180;
      const azimuth: number = change < Math.min(polar, Math.PI - polar)
        ? Math.asin(Math.min(1, Math.sin(change) / Math.sin(polar)))
        : Math.PI;
      if (reading.swing + degrees(change) >
          radius(reading.azimuth, degrees(azimuth))) return false;
      const twistRadius: number = change / (2 * Math.cos(polar / 2));
      return twistRadius < 1 && within(
        alias(reading.twist),
        degrees(2 * Math.asin(twistRadius)),
        limits.twist,
      );
    };
  });
  return (start, end): boolean => checks.every((check): boolean =>
    check(start, end),
  );
}
