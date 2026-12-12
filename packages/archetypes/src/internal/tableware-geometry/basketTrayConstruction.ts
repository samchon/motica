import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeTray } from "../../props/AutoMovieArchetypeTray";
import { TRAY_CLEARANCE } from "./TRAY_CLEARANCE";
import { TRAY_GRIP } from "./TRAY_GRIP";
import { TRAY_WALL } from "./TRAY_WALL";
import type { TrayConstructionBasketContact } from "./TrayConstructionBasketContact";
import { drawTrayConstruction } from "./drawTrayConstruction";

/**
 * Build a deep carry basket with an overhead grip.
 */
export function basketTrayConstruction(
  params: Omit<AutoMovieArchetypeTray.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<TrayConstructionBasketContact, AutoMovieArchetypeTray.Dimension> {
  const admitted = drawTrayConstruction<TrayConstructionBasketContact>("basket", params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const hz: number = d.depth / 2;
  const bar: number = d.height + TRAY_CLEARANCE;
  for (const [id, sign] of [
    ["frontPost", 1],
    ["backPost", -1],
  ] as const)
    builder.rod(
      id,
      TRAY_GRIP / 2,
      AutoMovieEngineVector3.create(
        0,
        d.height,
        sign * (hz - TRAY_WALL / 2),
      ),
      AutoMovieEngineVector3.create(
        0,
        bar,
        sign * (hz - TRAY_WALL / 2),
      ),
      { color: "#b08d57" },
    );
  builder.rod(
    "handle",
    TRAY_GRIP / 2,
    AutoMovieEngineVector3.create(0, bar, -hz + TRAY_WALL / 2),
    AutoMovieEngineVector3.create(0, bar, hz - TRAY_WALL / 2),
    { color: "#b08d57" },
  );
  builder.affordance({
    id: "handle",
    kind: "bar",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, bar, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "power",
    aperture: TRAY_GRIP,
    // The clear bar between the posts, which stand on the walls' mid-planes.
    length: d.depth - TRAY_WALL - TRAY_GRIP,
  });
  return { success: true, value: builder.build(d.mass) };
}
