import { AutoMovieEnginePhysics } from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMoviePhysicalShape,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedEquipment } from "../../animals/AutoMovieArchetypeQuadrupedEquipment";
import { refuseQuadrupedEquipmentSolid } from "./refuseQuadrupedEquipmentSolid";

/**
 * Admit a real axis-aligned side pad against each additional body sphere.
 *
 * @param spheres Additional body spheres, neutral model metres.
 * @param archetype Producer identity for structured equipment refusals.
 * @param id Side-pad identity used by geometry and refusal facts.
 * @param size Already admitted positive full box lengths, metres.
 * @param at Already admitted box centre in the neutral model frame, metres.
 * @param clearance Already admitted nonnegative body separation, metres; the
 *   plan defaults it to zero.
 * @returns The first sphere that lacks the required box separation.
 */
export function admitQuadrupedEquipmentBox(
  spheres: readonly AutoMovieArchetypeQuadrupedEquipment.ISphere[],
  archetype: string,
  id: string,
  size: IAutoMovieVector3,
  at: IAutoMovieVector3,
  clearance: number,
): IAutoMovieArchetypeError | null {
  const pose: IAutoMovieRigidTransform = {
    position: at,
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  };
  const shape: IAutoMoviePhysicalShape = {
    id,
    material: id,
    kind: "box",
    transform: {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
    halfExtents: { x: size.x / 2, y: size.y / 2, z: size.z / 2 },
  };
  const distanceTo = AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(
    shape,
  )(pose);
  for (const sphere of spheres) {
    const distance: number = distanceTo(sphere.centre, sphere.centre);
    if (distance < sphere.radius + clearance)
      return refuseQuadrupedEquipmentSolid(
        archetype,
        id,
        { size, at, clearance, sphere: sphere.id },
        sphere.id,
      );
  }
  return null;
}
