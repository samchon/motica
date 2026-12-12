import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypePaper } from "../../props/AutoMovieArchetypePaper";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { addPanelContactsStationeryDraw } from "./addPanelContactsStationeryDraw";
import { prepareStationeryDraw } from "./prepareStationeryDraw";

/** Build the selected paper format. */
export function createPaperArchetype(
  params: AutoMovieArchetypePaper.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypePaper.Affordance,
  AutoMovieArchetypePaper.Dimension
> {
  const format: AutoMovieArchetypePaper.Format =
    params.format === undefined ? "sheet" : params.format;
  if (!AutoMovieArchetypePaper.FORMATS.includes(format))
    return refuseArchetypeVariant(
      "stationery",
      "format",
      format,
      Object.fromEntries(AutoMovieArchetypePaper.FORMATS.map((name) => [name, true])),
    );

  const admitted = prepareStationeryDraw<
    "grip" | "face" | "fold" | "fold-edge" | "support-grip"
  >(format === "sheet" ? "paper" : "map", params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const width: number = d.width!;
  const length: number = d.length!;
  const thick: number = d.thickness!;
  const folded: boolean = format === "foldedMap";
  const baseThickness: number = folded ? thick / 2 : thick;

  builder.box(
    folded ? "map" : "sheet",
    AutoMovieEngineVector3.create(width, baseThickness, length),
    AutoMovieEngineVector3.create(0, baseThickness / 2, 0),
    { color: "#f4f2ec" },
  );
  if (folded) {
    // The crease runs between the folded layers, so both rest on the same plane when unfolded.
    const panelHeight: number = baseThickness * 1.5;
    builder.box(
      "panel",
      AutoMovieEngineVector3.create(width, baseThickness, length),
      AutoMovieEngineVector3.create(0, panelHeight, 0),
      { color: "#e4e2cd" },
    );
    builder.affordance({
      id: "fold",
      kind: "hinge",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(width / 2, baseThickness, 0),
        AutoMovieEngineVector3.create(0, 0, -1),
        AutoMovieEngineVector3.create(-1, 0, 0),
      ),
      extent: null,
      travel: 180,
      parts: ["panel"],
    });
    builder.affordance({
      id: "support-grip",
      kind: "handle",
      symmetry: "none",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, baseThickness / 2, length / 2),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      grip: "precision",
      aperture: baseThickness,
      length: width,
    });
    builder.affordance({
      id: "fold-edge",
      kind: "handle",
      symmetry: "none",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(-width / 2, panelHeight, 0),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      grip: "precision",
      aperture: baseThickness,
      rides: "fold",
    });
  }
  addPanelContactsStationeryDraw(
    builder,
    { width, length, thick },
    folded ? 0 : 0.02,
    folded ? "fold" : undefined,
  );
  return { success: true, value: builder.build(d.mass!) };
}
