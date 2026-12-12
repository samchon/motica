import type {
  AutoMovieHumanoidBone,
  AutoMovieSkinHelperBone,
  IAutoMovieBone,
  IAutoMovieHelperBone,
  IAutoMovieHelperDriver,
  IAutoMovieHelperPose,
  IAutoMovieJointAxes,
  IAutoMovieJointPose,
  IAutoMoviePose,
  IAutoMovieRestFrame,
  IAutoMovieSkeleton,
  IAutoMovieVector3,
} from "@automovie/interface";

import { CLINICAL_AXES } from "../kinematics/joint-axes/CLINICAL_AXES";
import { DEFAULT_JOINT_AXES } from "../kinematics/joint-axes/DEFAULT_JOINT_AXES";
import type { IHelperAddition } from "./IHelperAddition";
import type { IPreparedHelperDriver } from "./IPreparedHelperDriver";
import { clampHelperPose } from "./clampHelperPose";
import { findLastHelperPose } from "./findLastHelperPose";
import { findLastJointPose } from "./findLastJointPose";
import { prepareCloseHelpers } from "./prepareCloseHelpers";
import { prepareHelperDriverWeights } from "./prepareHelperDriverWeights";
import { shareOfFollowTerm } from "./shareOfFollowTerm";

/**
 * Prepare what following helpers and pose-space drivers add to a pose's
 * helper articulation.
 *
 * Each term of a following helper adds the share of its source bone's pose
 * angle on the term's source axis that the angle's sign selects, a null angle
 * read as zero, to the helper's angle on the term's helper axis; terms add.
 * Each driver weighs its examples by its source bone's articulation
 * (`prepareHelperDriverWeights`) and adds each example's helper articulation
 * in proportion to its weight: angles and slides add, and a scale adds its
 * departure from one. The sum with the helper's own pose is clamped to its
 * constraint and slide range once, then helpers closing a fissure in pairs
 * stop where their margins meet (`prepareCloseHelpers`). Read it on the pose
 * about to be placed, after gaze and expression joints are resolved, so a lid
 * follows its eye whether a pose or a channel turned it; a frame's helpers
 * depend on that frame's pose alone.
 *
 * @param skeleton The skeleton declaring the helpers and drivers.
 * @param jointAxes Clinical axes for the source bones that declare none.
 * @param restFrames Clinical rest frames of the source bones, where given.
 * @returns The reader of a pose; the pose itself when nothing follows, drives
 *   or closes a helper, or nothing moves or stops one.
 */
export function prepareResolveHelperFollow(
  skeleton: Pick<IAutoMovieSkeleton, "bones" | "helpers" | "drivers">,
  jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
  restFrames?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>>,
): (pose: IAutoMoviePose) => IAutoMoviePose {
  const helpers: readonly IAutoMovieHelperBone[] = skeleton.helpers ?? [];
  const followers: IAutoMovieHelperBone[] = helpers.filter(
    (helper: IAutoMovieHelperBone): boolean =>
      helper.follow !== undefined &&
      helper.follow !== null &&
      helper.follow.terms.length !== 0,
  );
  const drivers: IPreparedHelperDriver[] = (skeleton.drivers ?? []).map(
    (driver: IAutoMovieHelperDriver): IPreparedHelperDriver => {
      const weights: IPreparedHelperDriver["weights"] | null =
        prepareHelperDriverWeights(
          driver,
          skeleton.bones.find(
            (bone: IAutoMovieBone): boolean => bone.bone === driver.source,
          )?.axes ??
            jointAxes?.[driver.source] ??
            DEFAULT_JOINT_AXES,
          restFrames?.[driver.source],
        );
      if (weights === null)
        throw new Error(
          `helper driver "${driver.name}" has a singular kernel matrix: its examples' rotations of "${driver.source}" are not distinct at its radius`,
        );
      return { driver, weights };
    },
  );
  const close:
    | ((placed: IAutoMovieHelperPose[]) => IAutoMovieHelperPose[])
    | null = prepareCloseHelpers(helpers);
  if (followers.length === 0 && drivers.length === 0 && close === null)
    return (pose: IAutoMoviePose): IAutoMoviePose => pose;
  const slots: Map<AutoMovieSkinHelperBone, number> = new Map(
    helpers.map((helper: IAutoMovieHelperBone, index: number): [
      AutoMovieSkinHelperBone,
      number,
    ] => [helper.bone, index]),
  );
  const sums: IHelperAddition[] = helpers.map(
    (): IHelperAddition => ({
      turned: false,
      angles: { flexion: 0, abduction: 0, twist: 0 },
      slid: false,
      slide: { x: 0, y: 0, z: 0 },
      scaled: false,
      scale: { x: 0, y: 0, z: 0 },
    }),
  );

  return (pose: IAutoMoviePose): IAutoMoviePose => {
    for (const sum of sums) {
      sum.turned = false;
      sum.angles.flexion = 0;
      sum.angles.abduction = 0;
      sum.angles.twist = 0;
      sum.slid = false;
      sum.slide.x = 0;
      sum.slide.y = 0;
      sum.slide.z = 0;
      sum.scaled = false;
      sum.scale.x = 0;
      sum.scale.y = 0;
      sum.scale.z = 0;
    }
    let moved: boolean = false;
    for (const helper of followers) {
      const source: IAutoMovieJointPose | undefined = findLastJointPose(
        pose.joints,
        helper.follow!.source,
      );
      const sum: IHelperAddition = sums[slots.get(helper.bone)!]!;
      for (const term of helper.follow!.terms) {
        const share: number = shareOfFollowTerm(term, source);
        if (share === 0) continue;
        sum.angles[term.to] += share;
        sum.turned = true;
        moved = true;
      }
    }
    for (const { driver, weights } of drivers) {
      const read: Float64Array = weights(
        findLastJointPose(pose.joints, driver.source),
      );
      for (let k: number = 0; k < read.length; ++k) {
        const weight: number = read[k]!;
        if (weight === 0) continue;
        for (const example of driver.poses[k]!.helpers) {
          const slot: number | undefined = slots.get(example.bone);
          if (slot === undefined) continue;
          const sum: IHelperAddition = sums[slot]!;
          for (const axis of CLINICAL_AXES) {
            const angle: number = example[axis] ?? 0;
            if (angle === 0) continue;
            sum.angles[axis] += weight * angle;
            sum.turned = true;
            moved = true;
          }
          const slide: IAutoMovieVector3 | null | undefined =
            example.translation;
          if (slide !== undefined && slide !== null) {
            sum.slide.x += weight * slide.x;
            sum.slide.y += weight * slide.y;
            sum.slide.z += weight * slide.z;
            sum.slid = true;
            moved = true;
          }
          const scale: IAutoMovieVector3 | null | undefined = example.scale;
          if (scale !== undefined && scale !== null) {
            sum.scale.x += weight * (scale.x - 1);
            sum.scale.y += weight * (scale.y - 1);
            sum.scale.z += weight * (scale.z - 1);
            sum.scaled = true;
            moved = true;
          }
        }
      }
    }
    if (!moved) {
      if (close === null || pose.helpers === undefined) return pose;
      const closed: IAutoMovieHelperPose[] = close(pose.helpers);
      return closed === pose.helpers ? pose : { ...pose, helpers: closed };
    }
    const placed: IAutoMovieHelperPose[] = [...(pose.helpers ?? [])];
    helpers.forEach((helper: IAutoMovieHelperBone, index: number): void => {
      const sum: IHelperAddition = sums[index]!;
      if (!sum.turned && !sum.slid && !sum.scaled) return;
      const place: number = findLastHelperPose(placed, helper.bone);
      const own: IAutoMovieHelperPose | undefined =
        place < 0 ? undefined : placed[place];
      const translation: IAutoMovieVector3 | null | undefined = sum.slid
        ? {
            x: (own?.translation?.x ?? 0) + sum.slide.x,
            y: (own?.translation?.y ?? 0) + sum.slide.y,
            z: (own?.translation?.z ?? 0) + sum.slide.z,
          }
        : own?.translation;
      const scale: IAutoMovieVector3 | null | undefined = sum.scaled
        ? {
            x: (own?.scale?.x ?? 1) + sum.scale.x,
            y: (own?.scale?.y ?? 1) + sum.scale.y,
            z: (own?.scale?.z ?? 1) + sum.scale.z,
          }
        : own?.scale;
      const result: IAutoMovieHelperPose = clampHelperPose(helper, {
        bone: helper.bone,
        flexion: (own?.flexion ?? 0) + sum.angles.flexion,
        abduction: (own?.abduction ?? 0) + sum.angles.abduction,
        twist: (own?.twist ?? 0) + sum.angles.twist,
        ...(translation === undefined ? {} : { translation }),
        ...(scale === undefined ? {} : { scale }),
      });
      if (place < 0) placed.push(result);
      else placed[place] = result;
    });
    return { ...pose, helpers: close === null ? placed : close(placed) };
  };
}
