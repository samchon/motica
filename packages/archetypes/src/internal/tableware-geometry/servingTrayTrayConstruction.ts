import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeTray } from "../../props/AutoMovieArchetypeTray";
import { TRAY_WALL } from "./TRAY_WALL";
import type { TrayConstructionServingTrayContact } from "./TrayConstructionServingTrayContact";
import { drawTrayConstruction } from "./drawTrayConstruction";

/**
 * Build a low serving tray with opposing end grips, a flat-hand hold under
 * its floor's centre for a waiter's carry and a socket there for a glass.
 */
export function servingTrayTrayConstruction(
  params: Omit<AutoMovieArchetypeTray.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<TrayConstructionServingTrayContact, AutoMovieArchetypeTray.Dimension> {
  const admitted = drawTrayConstruction<TrayConstructionServingTrayContact>(
    "tray",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const hx: number = d.width / 2;
  const up: number = (d.height + TRAY_WALL) / 2;
  for (const [id, sign] of [
    ["leftHandle", 1],
    ["rightHandle", -1],
  ] as const)
    builder.affordance({
      id,
      kind: "handle",
      symmetry: "none",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(
          sign * (hx - TRAY_WALL / 2),
          up,
          0,
        ),
        AutoMovieEngineVector3.create(sign, 0, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      grip: "hook",
      aperture: TRAY_WALL,
      length: d.depth / 2,
    });
  // A waiter's flat hand under the floor's centre, fingers spread
  // forward, and the floor's centre where a glass stands.
  builder.affordance({
    id: "palm",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "hook",
    aperture: TRAY_WALL,
    length: d.depth / 2,
  });
  builder.affordance({
    id: "rest",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, TRAY_WALL, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
