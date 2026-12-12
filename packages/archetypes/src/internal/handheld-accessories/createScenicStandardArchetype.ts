import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeScenicStandard } from "../../props/AutoMovieArchetypeScenicStandard";
import { SCENIC_STANDARD_BANDS } from "./SCENIC_STANDARD_BANDS";
import { SCENIC_STANDARD_UNITS } from "./SCENIC_STANDARD_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build the selected scenic standard with seeded dimensions and grip sites. */
export function createScenicStandardArchetype(
  params: AutoMovieArchetypeScenicStandard.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeScenicStandard.Affordance,
  AutoMovieArchetypeScenicStandard.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeScenicStandard.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "scenicStandard",
      SCENIC_STANDARD_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeScenicStandard.Kind = params.kind;
  const dimensions: Record<
    AutoMovieArchetypeScenicStandard.Dimension,
    number
  > = draw.dimensions(SCENIC_STANDARD_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeScenicStandard.Affordance,
    AutoMovieArchetypeScenicStandard.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "wood",
    id: params.id,
    name: kind === "banner" ? "scenic banner" : "scenic roundel",
    draw,
  });
  const shaftRadius: number = dimensions.shaftDiameter / 2;
  const faceRadius: number = dimensions.headSpan / 2;
  const faceTop: number = dimensions.length - shaftRadius;
  const faceCenter: number = faceTop - faceRadius;
  const clearShaft: number = faceTop - dimensions.headSpan;

  // The head is mounted ahead of the staff, its back on the staff's front,
  // so the staff never shows across the face.
  const middle: number = shaftRadius + dimensions.faceDepth / 2;
  const front: number = shaftRadius + dimensions.faceDepth;
  builder.rod(
    "shaft",
    shaftRadius,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, dimensions.length, 0),
  );
  if (kind === "banner") {
    builder.rod(
      "crossbar",
      shaftRadius,
      AutoMovieEngineVector3.create(-faceRadius, faceTop, 0),
      AutoMovieEngineVector3.create(faceRadius, faceTop, 0),
    );
    builder.box(
      "panel",
      AutoMovieEngineVector3.create(
        dimensions.headSpan,
        dimensions.headSpan,
        dimensions.faceDepth,
      ),
      AutoMovieEngineVector3.create(0, faceCenter, middle),
      { color: "#885149" },
    );
  } else
    builder.rod(
      "panel",
      faceRadius,
      AutoMovieEngineVector3.create(0, faceCenter, shaftRadius),
      AutoMovieEngineVector3.create(0, faceCenter, front),
      { color: "#a77649" },
    );
  builder.affordance({
    id: "grip",
    kind: "handle",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, clearShaft / 2, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    symmetry: "round",
    aperture: dimensions.shaftDiameter,
    length: clearShaft,
  });
  builder.affordance({
    id: "face",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, faceCenter, front),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: dimensions.headSpan,
    depth: dimensions.headSpan,
  });
  return { success: true, value: builder.build(dimensions.mass) };
}
