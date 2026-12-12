import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";

/** Make a closed hexagonal prism phased to the matching six-sided socket. */
export function appendWheelServiceHex<Id extends string>(
  builder: AutoMovieArchetypeBuilder<Id, "mass">,
  id: string,
  radius: number,
  rear: number,
  front: number,
  color: string,
): void {
  const points: IAutoMovieVector3[] = [];
  for (let index: number = 0; index < 6; ++index) {
    const angle: number = (2 * Math.PI * index) / 6;
    const y: number = radius * Math.cos(angle);
    const z: number = radius * Math.sin(angle);
    points.push({ x: rear, y, z }, { x: front, y, z });
  }
  builder.convex(id, points, undefined, { color, surface: "steel" });
}
