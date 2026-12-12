import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeLongCane } from "../../props/AutoMovieArchetypeLongCane";
import { LONG_CANE_BANDS } from "./LONG_CANE_BANDS";
import { LONG_CANE_GRIP } from "./LONG_CANE_GRIP";
import { LONG_CANE_UNITS } from "./LONG_CANE_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A long white cane: a straight rigid shaft swept ahead of a blind traveller's
 * feet, held at its grip at the top and touching the floor at its tip.
 */
export function createLongCaneArchetype(
  params: AutoMovieArchetypeLongCane.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLongCane.Affordance,
  AutoMovieArchetypeLongCane.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeLongCane.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeLongCane.Dimension>(
      "longCane",
      LONG_CANE_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeLongCane.Dimension, number> =
    draw.dimensions(LONG_CANE_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeLongCane.Affordance,
    AutoMovieArchetypeLongCane.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: "long cane",
    draw,
  });
  const r: number = d.diameter / 2;
  const grip: number = d.length - LONG_CANE_GRIP / 2;
  builder.rod(
    "shaft",
    r,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, 0.25, 0),
    {
      color: "#c0262d",
    },
  );
  builder.rod(
    "white",
    r,
    AutoMovieEngineVector3.create(0, 0.25, 0),
    AutoMovieEngineVector3.create(0, d.length - LONG_CANE_GRIP, 0),
    { color: "#f2f2f2" },
  );
  builder.rod(
    "handle",
    r * 1.4,
    AutoMovieEngineVector3.create(0, d.length - LONG_CANE_GRIP, 0),
    AutoMovieEngineVector3.create(0, d.length, 0),
    { color: "#202020" },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, grip, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: 2.8 * r,
    length: LONG_CANE_GRIP,
  });
  builder.affordance({
    id: "tip",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
