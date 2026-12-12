import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeBed } from "../../furniture/AutoMovieArchetypeBed";
import type { BedConstructionPlatformContact } from "./BedConstructionPlatformContact";
import type { BedConstructionPlatformKind } from "./BedConstructionPlatformKind";
import { drawBedConstruction } from "./drawBedConstruction";

/**
 * Build a household bed or a mattress laid on the floor.
 */
export function platformBedConstruction(
  kind: BedConstructionPlatformKind,
  params: Omit<AutoMovieArchetypeBed.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<BedConstructionPlatformContact, AutoMovieArchetypeBed.Dimension> {
  const admitted = drawBedConstruction<BedConstructionPlatformContact>(kind, params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const width: number = d.width!;
  const length: number = d.length!;
  const thick: number = d.thickness!;
  const height: number = d.height ?? thick;
  builder.box(
    "mattress",
    AutoMovieEngineVector3.create(width, thick, length),
    AutoMovieEngineVector3.create(0, height - thick / 2, 0),
    { color: "#e7e3da", density: 0.3 },
  );
  if (kind !== "mattress") {
    builder.box(
      "base",
      AutoMovieEngineVector3.create(width, height - thick, length),
      AutoMovieEngineVector3.create(0, (height - thick) / 2, 0),
      { color: "#8a6a4a", density: 0.3 },
    );
    builder.box(
      "headboard",
      AutoMovieEngineVector3.create(width, height + 0.4, 0.04),
      AutoMovieEngineVector3.create(0, (height + 0.4) / 2, -length / 2 - 0.02),
      { color: "#8a6a4a" },
    );
  }
  builder.affordance({
    id: "surface",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, 0),
    ),
    extent: null,
    width,
    depth: length,
  });
  for (const [id, sign] of [
    ["leftSide", 1],
    ["rightSide", -1],
  ] as const)
    builder.affordance({
      id,
      kind: "seat",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create((sign * width) / 2, height, 0),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(0, 0, -sign),
      ),
      extent: null,
      width: length,
      depth: width / 2,
    });
  return { success: true, value: builder.build(d.mass!) };
}
