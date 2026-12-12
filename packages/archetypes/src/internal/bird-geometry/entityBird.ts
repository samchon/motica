import {
  AutoMovieEngineEntity,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieEffector,
  IAutoMovieEntity,
  IAutoMovieJointSpherical,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeBird } from "../../animals/AutoMovieArchetypeBird";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

/**
 * Reuse the stock model's placement and carrier frames while admitting
 * three-axis leg rotations and soles for the supported gait solver.
 */
export function entityBird(
  bird: AutoMovieArchetype<
    AutoMovieArchetypeBird.Affordance,
    AutoMovieArchetypeBird.Dimension
  >,
): IAutoMovieEntity {
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(bird);
  const legs: Set<string> = new Set();
  const effectors: IAutoMovieEffector[] = [];
  for (const side of ["left", "right"] as const) {
    const id: AutoMovieArchetypeBird.Leg = `${side}Foot`;
    const chain: AutoMovieArchetypeBird.Leg[] = [`${side}Knee`, `${side}Hock`, id];
    chain.forEach((joint: AutoMovieArchetypeBird.Leg): void => {
      legs.add(joint);
    });
    const frame: IAutoMovieTransform = bird.affordance(id).frame;
    const rotation: IAutoMovieTransform["rotation"] =
      AutoMovieEngineQuaternion.inverse(frame.rotation);
    const down: IAutoMovieVector3 = { x: 0, y: -frame.translation.y, z: 0 };
    effectors.push({
      id,
      kind: "foot",
      link: id,
      side,
      chain,
      contact: {
        position: AutoMovieEngineQuaternion.rotateVector(rotation, down),
        rotation,
      },
    });
  }
  return {
    ...entity,
    rig: {
      ...entity.rig,
      bones: entity.rig.bones.map(
        (bone: IAutoMovieArticulatedRig.IBone): IAutoMovieArticulatedRig.IBone =>
          legs.has(bone.bone) ? { ...bone, joint: LEG_JOINT } : bone,
      ),
    },
    effectors,
  };
}

/** The leg frames use +Y left, +Z up and +X forward. */
const LEG_JOINT: IAutoMovieJointSpherical = {
  type: "spherical",
  axes: {
    flexion: { x: 0, y: 1, z: 0 },
    abduction: { x: 1, y: 0, z: 0 },
    twist: { x: 0, y: 0, z: 1 },
  },
  limit: { type: "free" },
};
