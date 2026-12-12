import type {
  IAutoMoviePhysicalJoint,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareProjectPhysicalJointRotation } from "../physical-joint-targets/prepareProjectPhysicalJointRotation";
import { prepareSetPhysicalTargetJointRotation } from "../physical-joint-targets/prepareSetPhysicalTargetJointRotation";
import type { IPhysicalTargetForestInput } from "./IPhysicalTargetForestInput";
import type { ISolvePhysicalTargetForestCoordinate } from "./ISolvePhysicalTargetForestCoordinate";

/**
 * Prepare the poses of a candidate. They admit the seed once, then own only
 * branches changed from the accepted pose. The shared setter replaces vectors on
 * mutable pose shells, so unchanged accepted branches remain borrowed and
 * untouched.
 */
export function prepareSolvePhysicalTargetForestBuild(
  joints: readonly IAutoMoviePhysicalJoint[],
  coordinates: readonly ISolvePhysicalTargetForestCoordinate[],
  places: readonly (readonly number[])[],
  descendants: readonly string[][],
): (
  input: Pick<IPhysicalTargetForestInput, "targets">,
  parameters: readonly number[],
  base?: Readonly<Record<string, IAutoMovieRigidTransform>>,
  previous?: readonly number[],
) => Record<string, IAutoMovieRigidTransform> {
  const updates = joints.map((joint, index) => ({
    project: prepareProjectPhysicalJointRotation(joint),
    set: prepareSetPhysicalTargetJointRotation(joint, descendants[index]!),
  }));
  return (
    input: Pick<IPhysicalTargetForestInput, "targets">,
    parameters: readonly number[],
    base?: Readonly<Record<string, IAutoMovieRigidTransform>>,
    previous?: readonly number[],
  ): Record<string, IAutoMovieRigidTransform> => {
    const changed: boolean[] = joints.map((): boolean => false);
    for (const [index, { at }] of coordinates.entries())
      if (previous === undefined || parameters[index] !== previous[index])
        changed[at] = true;
    let poses: Record<string, IAutoMovieRigidTransform> = base
      ? { ...base }
      : Object.create(null);
    if (base === undefined)
      for (const [bone, pose] of Object.entries(input.targets))
        poses[bone] = {
          position: { ...pose.position },
          rotation: { ...pose.rotation },
        };
    else
      for (const [at, bones] of descendants.entries())
        if (changed[at])
          for (const bone of bones) poses[bone] = { ...base[bone]! };
    for (const [at, update] of updates.entries()) {
      if (base && !changed[at]) continue;
      const relative: IAutoMovieRigidTransform["rotation"] = {
        x: 0,
        y: 0,
        z: 0,
        w: 1,
      };
      for (const index of places[at]!)
        relative[coordinates[index]!.axis.axis] = Math.tan(
          Math.max(
            -Math.PI + 1e-12,
            Math.min(Math.PI - 1e-12, parameters[index]!),
          ) / 2,
        );
      const norm: number = Math.hypot(relative.x, relative.y, relative.z, 1);
      poses = update.set(
        poses,
        update.project({
          x: relative.x / norm,
          y: relative.y / norm,
          z: relative.z / norm,
          w: 1 / norm,
        }),
      );
    }
    return poses;
  };
}
