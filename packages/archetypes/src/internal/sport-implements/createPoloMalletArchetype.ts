import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypePoloMallet } from "../../sport/AutoMovieArchetypePoloMallet";
import { POLO_MALLET_BANDS } from "./POLO_MALLET_BANDS";
import { POLO_MALLET_CANE } from "./POLO_MALLET_CANE";
import { POLO_MALLET_GRIP_LENGTH } from "./POLO_MALLET_GRIP_LENGTH";
import { POLO_MALLET_SLING } from "./POLO_MALLET_SLING";
import { POLO_MALLET_UNITS } from "./POLO_MALLET_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A polo mallet: a cane shaft with a rubber-wrapped grip and a wrist sling at
 * its top, and a cigar-shaped head set across its foot, struck with the head's
 * long side.
 */
export function createPoloMalletArchetype(
  params: AutoMovieArchetypePoloMallet.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypePoloMallet.Affordance,
  AutoMovieArchetypePoloMallet.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypePoloMallet.Dimension> =
  new AutoMovieArchetypeDrawSession<AutoMovieArchetypePoloMallet.Dimension>(
    "poloMallet",
    POLO_MALLET_UNITS,
    seed,
    params,
    errors,
  );
  const d: Record<AutoMovieArchetypePoloMallet.Dimension, number> =
  draw.dimensions(POLO_MALLET_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
  AutoMovieArchetypePoloMallet.Affordance,
  AutoMovieArchetypePoloMallet.Dimension
> = new AutoMovieArchetypeBuilder({
  material: "wood",
  id: params.id,
  name: "poloMallet",
  draw,
});
  const r: number = d.headDiameter / 2;
  builder.rod(
    "head",
    r,
    AutoMovieEngineVector3.create(-d.headLength / 2 + r, r, 0),
    AutoMovieEngineVector3.create(d.headLength / 2 - r, r, 0),
    { color: "#d9c7a0", density: 1.2, round: true },
  );
  builder.rod(
    "shaft",
    POLO_MALLET_CANE / 2,
    AutoMovieEngineVector3.create(0, 2 * r, 0),
    AutoMovieEngineVector3.create(0, d.length - POLO_MALLET_GRIP_LENGTH, 0),
    {
      color: "#c8a86b",
    },
  );
  builder.rod(
    "grip",
    d.gripDiameter / 2,
    AutoMovieEngineVector3.create(0, d.length - POLO_MALLET_GRIP_LENGTH, 0),
    AutoMovieEngineVector3.create(0, d.length, 0),
    {
      color: "#2b2622",
    },
  );
  const top: number = d.length;
  const corners: readonly ReturnType<typeof AutoMovieEngineVector3.create>[] = [
    AutoMovieEngineVector3.create(0, top, 0),
    AutoMovieEngineVector3.create(
      POLO_MALLET_SLING / 2,
      top - POLO_MALLET_SLING / 2,
      0,
    ),
    AutoMovieEngineVector3.create(0, top - POLO_MALLET_SLING, 0),
    AutoMovieEngineVector3.create(
      -POLO_MALLET_SLING / 2,
      top - POLO_MALLET_SLING / 2,
      0,
    ),
  ];
  corners.forEach((from, k: number): void => {
    builder.rod(`sling${k}`, 0.004, from, corners[(k + 1) % corners.length]!, {
      color: "#4a3b2a",
    });
  });
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(
        0,
        d.length - POLO_MALLET_GRIP_LENGTH / 2,
        0,
      ),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: d.gripDiameter,
    length: POLO_MALLET_GRIP_LENGTH,
  });
  builder.affordance({
    id: "sling",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, top - POLO_MALLET_SLING / 2, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: POLO_MALLET_SLING,
    length: POLO_MALLET_SLING,
  });
  builder.affordance({
    id: "head",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, r, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "face",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, r, r),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: d.headLength,
  });
  return { success: true, value: builder.build(d.mass) };
}
