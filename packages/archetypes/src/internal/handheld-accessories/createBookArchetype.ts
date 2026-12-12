import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeBook } from "../../props/AutoMovieArchetypeBook";
import type { IStationeryDrawParams } from "./IStationeryDrawParams";
import { STATIONERY_DRAW_BANDS } from "./STATIONERY_DRAW_BANDS";
import { prepareStationeryDraw } from "./prepareStationeryDraw";

/** Build a closed book resting on its back at model Y zero. */
export function createBookArchetype(
  params: Pick<
    IStationeryDrawParams,
    "id" | "width" | "length" | "thickness" | "mass"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBook.Affordance,
  AutoMovieArchetypeBook.Dimension
> {
  const admitted = prepareStationeryDraw<AutoMovieArchetypeBook.Affordance>(
    "book",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const width: number = d.width!;
  const length: number = d.length!;
  const thick: number = d.thickness!;

  // Give one leaf a layer of the closed book's existing thickness.
  const pageThickness: number = STATIONERY_DRAW_BANDS.paper.thickness!.minimum;
  const pageHeight: number = (thick + pageThickness) / 2;
  builder.box(
    "back",
    AutoMovieEngineVector3.create(width, thick / 2, length),
    AutoMovieEngineVector3.create(0, thick / 4, 0),
    { color: "#7a3b2e" },
  );
  builder.box(
    "front",
    AutoMovieEngineVector3.create(width, thick / 2 - pageThickness, length),
    AutoMovieEngineVector3.create(0, (3 * thick) / 4 + pageThickness / 2, 0),
    { color: "#8d4636" },
  );
  builder.box(
    "leaf",
    AutoMovieEngineVector3.create(width, pageThickness, length),
    AutoMovieEngineVector3.create(0, pageHeight, 0),
    { color: "#f4f2ec" },
  );
  builder.affordance({
    id: "hinge",
    kind: "hinge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(-width / 2, thick / 2, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    travel: 180,
    parts: ["front"],
  });
  builder.affordance({
    id: "page",
    kind: "hinge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(-width / 2, pageHeight, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    travel: 180,
    parts: ["leaf"],
  });
  builder.affordance({
    id: "page-edge",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(width / 2, pageHeight, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "precision",
    aperture: pageThickness,
    rides: "page",
  });

  // The closed book is held by its spine, the `-X` edge the hinge lies on, which stays where it is when the book opens.
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(-width / 2, thick / 2, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "power",
    aperture: thick,
    length,
  });
  builder.affordance({
    id: "face",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, thick, 0),
    ),
    extent: null,
    width,
    depth: length,
    rides: "hinge",
  });
  builder.affordance({
    id: "edge",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(
        width / 2,
        (3 * thick) / 4 + pageThickness / 2,
        0,
      ),
      AutoMovieEngineVector3.create(1, 0, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "precision",
    length,
    rides: "hinge",
  });
  return { success: true, value: builder.build(d.mass!) };
}
