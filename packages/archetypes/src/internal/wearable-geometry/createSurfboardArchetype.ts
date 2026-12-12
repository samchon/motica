import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeSurfboard } from "../../sport/AutoMovieArchetypeSurfboard";
import type { ISurfboardModel } from "./ISurfboardModel";
import { SURFBOARD_BANDS } from "./SURFBOARD_BANDS";
import { SURFBOARD_MODELS } from "./SURFBOARD_MODELS";
import { SURFBOARD_UNITS } from "./SURFBOARD_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A shortboard lying flat on the ground, its length along `Z` and its nose
 * toward `-Z`.
 */
export function createSurfboardArchetype(
  params: AutoMovieArchetypeSurfboard.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSurfboard.Affordance,
  AutoMovieArchetypeSurfboard.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeSurfboard.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeSurfboard.Dimension>(
      "surfboard",
      SURFBOARD_UNITS,
      seed,
      params,
      errors,
    );
  const model: ISurfboardModel =
    draw.model<AutoMovieArchetypeSurfboard.Model>(
      "model",
      params.model,
      SURFBOARD_MODELS,
    );
  const d: Partial<Record<AutoMovieArchetypeSurfboard.Dimension, number>> = {
    ...draw.dimensions(SURFBOARD_BANDS),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeSurfboard.Affordance,
    AutoMovieArchetypeSurfboard.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "plastic",
    id: params.id,
    name: `surfboard ${model.name}`,
    draw,
  });
  const length: number = d.length!;
  const width: number = d.width!;
  const thickness: number = d.thickness!;
  builder.box(
    "board",
    AutoMovieEngineVector3.create(width, thickness, length),
    AutoMovieEngineVector3.create(0, thickness / 2, 0),
    {
      color: "#f4f1e8",
      density: 0.15,
    },
  );
  builder.affordance({
    id: "deck",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, thickness, 0),
    ),
    extent: null,
    width,
    depth: length,
  });
  builder.affordance({
    id: "prone",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, thickness, length / 12),
    ),
    extent: null,
    width,
    depth: length / 3,
  });
  // The two palm patches sit inside the material rails, ahead of the prone hips.
  for (const [id, sign] of [
    ["leftPalm", -1],
    ["rightPalm", 1],
  ] as const)
    builder.affordance({
      id,
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(
          (sign * width) / 3,
          thickness,
          -length / 6,
        ),
      ),
      extent: null,
      width: width / 3,
      depth: length / 6,
    });
  builder.affordance({
    id: "rail",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(width / 2, thickness / 2, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "power",
    aperture: thickness,
  });
  for (const [id, sign] of [
    ["frontStance", -1],
    ["rearStance", 1],
  ] as const)
    builder.affordance({
      id,
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, thickness, (sign * length) / 5),
      ),
      extent: null,
      width,
      depth: length / 5,
    });
  for (const [id, sign] of [
    ["leftRail", 1],
    ["rightRail", -1],
  ] as const)
    builder.affordance({
      id,
      kind: "ledge",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create((sign * width) / 2, 0, 0),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(0, 0, -sign),
      ),
      extent: null,
      length,
    });
  return { success: true, value: builder.build(d.mass!) };
}
