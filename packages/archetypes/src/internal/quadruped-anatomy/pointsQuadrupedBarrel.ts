import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IQuadrupedBarrelSection } from "./IQuadrupedBarrelSection";
import { QUADRUPED_BARREL_LATITUDES } from "./QUADRUPED_BARREL_LATITUDES";
import { QUADRUPED_BARREL_SIDES } from "./QUADRUPED_BARREL_SIDES";
import { ringQuadrupedBarrel } from "./ringQuadrupedBarrel";

/**
 * The hull's generating points in the part's frame.
 *
 * @param section The section.
 * @param length The axis's length between the ends' centres, metres.
 * @param capDepth Depth of each cap along the axis, metres.
 * @returns The two cylinder rings, the cap rings and the two poles.
 */
export function pointsQuadrupedBarrel(
  section: IQuadrupedBarrelSection,
  length: number,
  capDepth: number = section.halfDepth,
): IAutoMovieVector3[] {
  const half: number = length / 2;
  const result: IAutoMovieVector3[] = [];
  for (const sign of [-1, 1])
    for (let k: number = 0; k < QUADRUPED_BARREL_LATITUDES; k++) {
      const angle: number = (k * Math.PI) / (2 * QUADRUPED_BARREL_LATITUDES);
      const shrink: number = Math.cos(angle);
      const y: number = sign * (half + capDepth * Math.sin(angle));
      for (let j: number = 0; j < QUADRUPED_BARREL_SIDES; j++)
        result.push(ringQuadrupedBarrel(section, shrink, j, y));
    }
  result.push({ x: 0, y: -(half + capDepth), z: 0 });
  result.push({ x: 0, y: half + capDepth, z: 0 });
  return result;
}
