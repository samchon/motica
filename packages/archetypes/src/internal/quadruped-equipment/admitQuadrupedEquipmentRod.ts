import type { IAutoMovieArchetypeError, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedEquipment } from "../../animals/AutoMovieArchetypeQuadrupedEquipment";
import { refuseQuadrupedEquipmentSolid } from "./refuseQuadrupedEquipmentSolid";

/**
 * Admit a real capped cylinder against each additional body sphere.
 *
 * @param spheres Additional body spheres, neutral model metres.
 * @param archetype Producer identity for structured equipment refusals.
 * @param id Cylinder identity used by refusal facts.
 * @param radius Already admitted positive cylinder radius, metres.
 * @param from First admitted cylinder endpoint in the neutral model, metres.
 * @param to Second admitted endpoint with a positive span, metres.
 * @param clearance Already admitted nonnegative body separation, metres; the
 *   plan defaults it to zero.
 * @returns The first sphere that lacks the required cylinder separation.
 */
export function admitQuadrupedEquipmentRod(
  spheres: readonly AutoMovieArchetypeQuadrupedEquipment.ISphere[],
  archetype: string,
  id: string,
  radius: number,
  from: IAutoMovieVector3,
  to: IAutoMovieVector3,
  clearance: number,
): IAutoMovieArchetypeError | null {
  const dx: number = to.x - from.x;
  const dy: number = to.y - from.y;
  const dz: number = to.z - from.z;
  const length: number = Math.hypot(dx, dy, dz);
  for (const sphere of spheres) {
    const x: number = sphere.centre.x - from.x;
    const y: number = sphere.centre.y - from.y;
    const z: number = sphere.centre.z - from.z;
    const axial: number =
      x * (dx / length) + y * (dy / length) + z * (dz / length);
    const radial: number = Math.hypot(
      x - axial * (dx / length),
      y - axial * (dy / length),
      z - axial * (dz / length),
    );
    const distance: number = Math.hypot(
      Math.max(0, radial - radius),
      Math.max(0, -axial, axial - length),
    );
    if (distance < sphere.radius + clearance)
      return refuseQuadrupedEquipmentSolid(
        archetype,
        id,
        { radius, from, to, clearance, sphere: sphere.id },
        sphere.id,
      );
  }
  return null;
}
