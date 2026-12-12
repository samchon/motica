import type {
  AutoMovieHumanoidBone,
  IAutoMovieBone,
  IAutoMovieHelperBone,
  IAutoMovieHelperDriver,
  IAutoMovieHelperDriverPose,
  IAutoMovieSkeleton,
  IAutoMovieViolationAppendRotationSink,
} from "@automovie/interface";

import { prepareHelperDriverWeights } from "../helper-joints/prepareHelperDriverWeights";
import { CLINICAL_AXES } from "../kinematics/joint-axes/CLINICAL_AXES";
import { DEFAULT_JOINT_AXES } from "../kinematics/joint-axes/DEFAULT_JOINT_AXES";
import { validateClinicalJointAxesBasis } from "../kinematics/joint-axes/validateClinicalJointAxesBasis";
import { validateHelperDriverExample } from "./validateHelperDriverExample";

/**
 * Admit a skeleton's pose-space helper drivers.
 *
 * Each driver needs a name no other driver takes, a source among the bones, a
 * finite radius above zero, a threshold in `[0, 1)` and at least two examples
 * with distinct names, finite angles and helper articulations of declared
 * helpers, at most one per helper, with finite angles and slides and finite
 * positive scales. Its examples must be distinct rotations of the source at
 * its radius: the kernel matrix on the source's own axes, or the default axes
 * where it declares none, must factor.
 *
 * @param skeleton The skeleton declaring the drivers.
 * @param path Diagnostic path of `skeleton`.
 * @param collector Receives the violations.
 */
export function validateHelperDrivers(
  skeleton: IAutoMovieSkeleton,
  path: string,
  collector: IAutoMovieViolationAppendRotationSink,
): void {
  const bones: Map<AutoMovieHumanoidBone, IAutoMovieBone> = new Map(
    skeleton.bones.map((bone: IAutoMovieBone): [
      AutoMovieHumanoidBone,
      IAutoMovieBone,
    ] => [bone.bone, bone]),
  );
  const helpers: Set<string> = new Set(
    (skeleton.helpers ?? []).map(
      (helper: IAutoMovieHelperBone): string => helper.bone,
    ),
  );
  const names: Set<string> = new Set();
  (skeleton.drivers ?? []).forEach(
    (driver: IAutoMovieHelperDriver, i: number): void => {
      const dp: string = `${path}.drivers[${i}]`;
      if (names.has(driver.name))
        collector.push(
          "type",
          `${dp}.name`,
          `helper driver "${driver.name}" is declared more than once`,
          driver.name,
        );
      names.add(driver.name);
      const source: IAutoMovieBone | undefined = bones.get(driver.source);
      if (source === undefined)
        collector.push(
          "type",
          `${dp}.source`,
          `driver source "${driver.source}" is not a bone of the skeleton`,
          driver.source,
        );
      let sound: boolean = source !== undefined;
      if (!(Number.isFinite(driver.radius) && driver.radius > 0)) {
        collector.push(
          "range",
          `${dp}.radius`,
          "driver radius must be finite degrees above zero",
          driver.radius,
        );
        sound = false;
      }
      if (!(driver.threshold >= 0 && driver.threshold < 1))
        collector.push(
          "range",
          `${dp}.threshold`,
          "driver threshold must be finite in [0, 1)",
          driver.threshold,
        );
      if (driver.poses.length < 2) {
        collector.push(
          "range",
          `${dp}.poses`,
          "a driver needs at least two example poses",
          driver.poses.length,
        );
        sound = false;
      }
      const examples: Set<string> = new Set();
      driver.poses.forEach(
        (pose: IAutoMovieHelperDriverPose, k: number): void => {
          const pp: string = `${dp}.poses[${k}]`;
          if (examples.has(pose.name))
            collector.push(
              "type",
              `${pp}.name`,
              `driver example "${pose.name}" is declared more than once`,
              pose.name,
            );
          examples.add(pose.name);
          for (const axis of CLINICAL_AXES)
            if (!Number.isFinite(pose[axis])) {
              collector.push(
                "range",
                `${pp}.${axis}`,
                "driver example angle must be finite degrees",
                pose[axis],
              );
              sound = false;
            }
          validateHelperDriverExample(pose, pp, helpers, collector);
        },
      );
      if (
        sound &&
        (source!.axes === undefined ||
          validateClinicalJointAxesBasis(source!.axes, `${dp}.source`)
            .length === 0) &&
        prepareHelperDriverWeights(
          driver,
          source!.axes ?? DEFAULT_JOINT_AXES,
          undefined,
        ) === null
      )
        collector.push(
          "range",
          `${dp}.poses`,
          `driver examples must be distinct rotations of "${driver.source}" at the driver's radius; its kernel matrix is singular`,
          driver.poses.length,
        );
    },
  );
}
