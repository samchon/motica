import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeSki } from "../../sport/AutoMovieArchetypeSki";
import type { ISkiLength } from "./ISkiLength";
import { SKI_BANDS } from "./SKI_BANDS";
import { SKI_LENGTHS } from "./SKI_LENGTHS";
import { SKI_STANCE } from "./SKI_STANCE";
import { SKI_UNITS } from "./SKI_UNITS";
import { SKI_WIDTH } from "./SKI_WIDTH";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** An alpine ski lying flat on the snow, its tip toward `-Z`. */
export function createSkiArchetype(
  params: AutoMovieArchetypeSki.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSki.Affordance,
  AutoMovieArchetypeSki.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeSki.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeSki.Dimension>(
      "ski",
      SKI_UNITS,
      seed,
      params,
      errors,
    );
  const length: ISkiLength = draw.model("size", params.size, SKI_LENGTHS);
  const d: Record<AutoMovieArchetypeSki.Dimension, number> = {
    ...draw.dimensions(SKI_BANDS),
    ...length.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeSki.Affordance,
    AutoMovieArchetypeSki.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "plastic",
    id: params.id,
    name: `ski ${length.name}`,
    draw,
  });
  const half: number = d.length / 2;
  const thick: number = d.thickness;
  const contactWidth: number = (SKI_WIDTH.waist + SKI_WIDTH.tail) / 2;
  const contactLength: number = 2 * Math.min(SKI_STANCE, half - SKI_STANCE);
  builder.box(
    "forebody",
    AutoMovieEngineVector3.create(
      (SKI_WIDTH.tip + SKI_WIDTH.waist) / 2,
      thick,
      half,
    ),
    AutoMovieEngineVector3.create(0, thick / 2, -half / 2),
    { color: "#d6202b" },
  );
  builder.box(
    "afterbody",
    AutoMovieEngineVector3.create(contactWidth, thick, half),
    AutoMovieEngineVector3.create(0, thick / 2, half / 2),
    { color: "#d6202b" },
  );
  builder.affordance({
    id: "stance",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, thick, SKI_STANCE),
    ),
    extent: null,
    width: SKI_WIDTH.waist,
  });
  builder.affordance({
    id: "base",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, SKI_STANCE),
    ),
    extent: null,
    width: contactWidth,
    depth: contactLength,
  });
  for (const [id, sign] of [
    ["leftEdge", 1],
    ["rightEdge", -1],
  ] as const)
    builder.affordance({
      id,
      kind: "ledge",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create((sign * contactWidth) / 2, 0, SKI_STANCE),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(0, 0, -sign),
      ),
      extent: null,
      length: contactLength,
    });
  return { success: true, value: builder.build(d.mass) };
}
