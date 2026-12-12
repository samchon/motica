import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeInfant } from "../../props/AutoMovieArchetypeInfant";
import { INFANT_BANDS } from "./INFANT_BANDS";
import { INFANT_UNITS } from "./INFANT_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A swaddled infant: a coarse bundle with a head, carried as a prop. */
export function createInfantArchetype(
  params: AutoMovieArchetypeInfant.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeInfant.Affordance,
  AutoMovieArchetypeInfant.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeInfant.Dimension> =
    new AutoMovieArchetypeDrawSession("infant", INFANT_UNITS, seed, params, errors);
  const d: Record<AutoMovieArchetypeInfant.Dimension, number> =
    draw.dimensions(INFANT_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeInfant.Affordance,
    AutoMovieArchetypeInfant.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: "a swaddled infant",
    material: "fabric",
    draw,
  });
  const r: number = d.head / 2;
  const body: number = d.length - d.head;
  const half: number = 0.06;
  builder.box(
    "bundle",
    AutoMovieEngineVector3.create(0.14, body, 2 * half),
    AutoMovieEngineVector3.create(0, body / 2, 0),
    {
      color: "#e9e1d3",
      share: 0.75,
    },
  );
  builder.ball("head", r, AutoMovieEngineVector3.create(0, body + r, 0), {
    color: "#e7c1a3",
    share: 0.25,
  });
  builder.affordance({
    id: "seat",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "power",
    aperture: 2 * half,
    length: 0.14,
  });
  builder.affordance({
    id: "nape",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, body, -half),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    width: 0.08,
  });
  builder.affordance({
    id: "back",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, body * 0.55, -half),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    width: 0.12,
  });
  builder.affordance({
    id: "mouth",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, body + r * 0.8, r * 0.9),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "head",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, body + r, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
