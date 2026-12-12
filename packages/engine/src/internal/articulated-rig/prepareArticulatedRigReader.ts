import type {
  IAutoMovieArticulatedRigReader,
  IAutoMovieQuaternion,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { multiply, rotateVector } from "../rotation/quaternion";
import { add } from "../vectors/vector3";
import type { ArticulatedRotation } from "./ArticulatedRotation";
import type { IArticulatedJoint } from "./IArticulatedJoint";
import type { IArticulatedMotion } from "./IArticulatedMotion";
import type { IArticulatedMove } from "./IArticulatedMove";
import type { IArticulatedRigBinding } from "./IArticulatedRigBinding";
import type { IPreparedArticulation } from "./IPreparedArticulation";
import type { ITravels } from "./ITravels";
import { admitRigidTransform } from "./admitRigidTransform";
import { couplingOrder } from "./couplingOrder";
import { isScalarJoint } from "./isScalarJoint";
import { prepareArticulatedMotion } from "./prepareArticulatedMotion";
import { prepareResolveTravels } from "./prepareResolveTravels";

/**
 * Prepare generic rigid FK over an admitted rig binding.
 *
 * Couplings and interlocks are resolved by the binding's places before any
 * spatial transform, and every read composes links parents first.
 *
 * @param binding The admitted rig.
 * @returns The rig's reader.
 * @throws {RangeError} For a coupling or interlock that names no one-axis
 *   joint, a coupling cycle or a malformed coupling map.
 */
export function prepareArticulatedRigReader<Bone extends string>(
  binding: IArticulatedRigBinding<Bone>,
): IAutoMovieArticulatedRigReader<Bone> {
  const { ordered, bones: names, places, parents } = binding;
  const scalar: readonly boolean[] = ordered.map(
    (node: IPreparedArticulation<Bone>): boolean => isScalarJoint(node.joint),
  );
  const { resolution, leaders } = couplingOrder(ordered, places);
  const holders: number[] = [];
  // An interlock must name a one-axis joint of the rig to be held by.
  for (const at of resolution) {
    const joint: IArticulatedJoint = ordered[at]!.joint;
    if (joint.type === "fixed" || joint.type === "spherical") continue;
    if (joint.interlock === null) continue;
    const by: number = places.get(joint.interlock.by as Bone) ?? -1;
    if (scalar[by] !== true)
      throw new RangeError(
        `Articulated ${names[at]} is interlocked by ${joint.interlock.by}, no one-axis joint`,
      );
    holders[at] = by;
  }
  const resolveTravels: ITravels = prepareResolveTravels(
    resolution,
    ordered,
    names,
    leaders,
    holders,
  );
  const motions: readonly IArticulatedMove[] = ordered.map(
    (node: IPreparedArticulation<Bone>): IArticulatedMove =>
      prepareArticulatedMotion(node),
  );

  function placeLink(
    k: number,
    parent: Pick<IAutoMovieTransform, "translation" | "rotation">,
    angles: ArticulatedRotation | undefined,
    travel: number | undefined,
  ): IAutoMovieTransform {
    const node: IPreparedArticulation<Bone> = ordered[k]!;
    const motion: IArticulatedMotion = motions[k]!(angles, travel);
    const offset: IAutoMovieVector3 = add(
      node.rest.translation,
      rotateVector(node.rest.rotation, motion.translation),
    );
    const local: IAutoMovieQuaternion = multiply(
      node.rest.rotation,
      motion.rotation,
    );
    return admitRigidTransform({
      translation: add(
        parent.translation,
        rotateVector(parent.rotation, offset),
      ),
      rotation: multiply(parent.rotation, local),
      scale: { x: 1, y: 1, z: 1 },
    });
  }

  // A read of some links composes them and their ancestors alone, in the
  // same parent-first order by the same expressions, so each frame is the
  // full read's (ozz's LocalToModelJob converts only the joint range its
  // `from` and `to` name; ozz-animation 744eb9d,
  // include/ozz/animation/runtime/local_to_model_job.h:86-99).
  function demand(
    only?: readonly Bone[],
  ): IAutoMovieArticulatedRigReader.IDemand {
    const needed: boolean[] = ordered.map((): boolean => only === undefined);
    for (const bone of only ?? []) {
      const at: number = places.get(bone) ?? -1;
      if (at < 0) throw new RangeError(`No articulated bone ${bone}`);
      for (let k: number = at; k >= 0 && !needed[k]!; k = parents[k]!)
        needed[k] = true;
    }
    function read(joints?: readonly (ArticulatedRotation | undefined)[], root?: IAutoMovieTransform): readonly (IAutoMovieTransform | undefined)[];
    function read(joints: readonly (ArticulatedRotation | undefined)[] | undefined, root: IAutoMovieTransform | undefined, travels: readonly (number | undefined)[], order: readonly number[]): IAutoMovieArticulatedRigReader.IScalarResult;
    function read(
        joints: readonly (ArticulatedRotation | undefined)[] = [],
        root?: IAutoMovieTransform,
        ...given:
          | []
          | [
              travels: readonly (number | undefined)[],
              order: readonly number[],
            ]
      ): readonly (IAutoMovieTransform | undefined)[] | IAutoMovieArticulatedRigReader.IScalarResult {
        const [travels = [], order = []] = given;
        for (let k: number = 0; k < joints.length; k++)
          if (
            joints[k] !== undefined &&
            ordered[k]?.joint.type !== "spherical"
          )
            throw new RangeError(
              `No spherical articulated bone ${names[k] ?? k}`,
            );
        for (const k of order)
          if (scalar[k] !== true)
            throw new RangeError(
              `No one-axis articulated bone ${names[k] ?? k}`,
            );
        const admitted: ReturnType<ITravels> = resolveTravels(
          travels,
          order,
        );
        if (!admitted.success) {
          if (given.length === 0) throw new RangeError(admitted.errors[0]!.reason);
          return admitted;
        }
        const values: readonly (number | undefined)[] = admitted.value;
        const world: (IAutoMovieTransform | undefined)[] = [];
        const origin: IAutoMovieTransform =
          root === undefined
            ? {
                translation: { x: 0, y: 0, z: 0 },
                rotation: { x: 0, y: 0, z: 0, w: 1 },
                scale: { x: 1, y: 1, z: 1 },
              }
            : admitRigidTransform(root);
        for (let k: number = 0; k < ordered.length; k++) {
          if (!needed[k]!) continue;
          const node: IPreparedArticulation<Bone> = ordered[k]!;
          const parent: IAutoMovieTransform =
            node.parent === null ? origin : world[parents[k]!]!;
          world[k] = placeLink(k, parent, joints[k], values[k]);
        }
        return given.length === 0 ? world : { ...admitted, value: world };
    }
    return { read };
  }

  function prepareSphericalPath(
    parent: Bone,
    links: readonly Bone[],
  ): IAutoMovieArticulatedRigReader.ISphericalPath | undefined {
    let previous: number = places.get(parent) ?? -1;
    if (previous < 0 || links.length === 0) return undefined;
    const path: number[] = [];
    for (const link of links) {
      const row: number = places.get(link) ?? -1;
      if (
        row < 0 ||
        parents[row] !== previous ||
        ordered[row]!.joint.type !== "spherical"
      )
        return undefined;
      path.push(row);
      previous = row;
    }
    const neutral: ReturnType<ITravels> = resolveTravels([], []);
    if (!neutral.success) throw new RangeError(neutral.errors[0]!.reason);
    const travel: readonly (number | undefined)[] = neutral.value;
    return (frame, angles) => {
      // The previously admitted parent already owns its normalized rotation.
      let placed: Pick<IAutoMovieTransform, "translation" | "rotation"> = {
        translation: frame.position,
        rotation: frame.rotation,
      };
      for (const [index, row] of path.entries())
        placed = placeLink(row, placed, angles[index], travel[row]);
      return { position: placed.translation, rotation: placed.rotation };
    };
  }
  return { bones: names, demand, prepareSphericalPath };
}
