import type { IAutoMovieAffordance } from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";

/** The individual hands occupy adjacent halves of a cylindrical grip along +Y. */
export function splitTwoHandGrip(
  middle: number,
  span: number,
  diameter: number,
  primaryTowardPositiveY: boolean,
): IAutoMovieAffordance<"primaryGrip" | "supportGrip">[] {
  return (["primaryGrip", "supportGrip"] as const).map((id) => {
    const above: boolean = (id === "primaryGrip") === primaryTowardPositiveY;
    return {
      id,
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        { x: 0, y: middle + (above ? span : -span) / 4, z: 0 },
        { x: 0, y: 0, z: -1 },
        { x: 0, y: 1, z: 0 },
      ),
      extent: null,
      grip: "power",
      aperture: diameter,
      length: span / 2,
    };
  });
}
