import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRake } from "../../props/AutoMovieArchetypeRake";
import { RAKE_BANDS } from "./RAKE_BANDS";
import { RAKE_UNITS } from "./RAKE_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A garden rake or a hoe: a crosswise head on a long handle, pulled along the
 * ground in two hands.
 */
export function createRakeArchetype(
  params: AutoMovieArchetypeRake.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRake.Affordance,
  AutoMovieArchetypeRake.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeRake.Dimension> =
    new AutoMovieArchetypeDrawSession("rake", RAKE_UNITS, seed, params, errors);
  const d: Record<AutoMovieArchetypeRake.Dimension, number> =
    draw.dimensions(RAKE_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const hoe: boolean = params.kind === "hoe";
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeRake.Affordance,
    AutoMovieArchetypeRake.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: hoe ? "a hoe" : "a garden rake",
    material: "steel",
    draw,
  });
  const tines: number = 0.08;
  builder.box(
    "head",
    AutoMovieEngineVector3.create(d.width, 0.03, 0.03),
    AutoMovieEngineVector3.create(0, 0.015, 0),
    {
      color: "#5c6066",
      share: 0.35,
    },
  );
  builder.box(
    "tines",
    AutoMovieEngineVector3.create(d.width, hoe ? 0.1 : 0.01, tines),
    AutoMovieEngineVector3.create(0, hoe ? -0.02 : 0.005, tines / 2 + 0.015),
    { color: "#5c6066", share: 0.15 },
  );
  builder.affordance({
    id: "face",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0.005, tines + 0.015),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    width: d.width,
  });
  builder.rod(
    "handle",
    0.014,
    AutoMovieEngineVector3.create(0, 0.03, 0),
    AutoMovieEngineVector3.create(0, d.length, 0),
    {
      color: "#b98d5b",
      share: 0.5,
    },
  );
  builder.affordance({
    id: "shaft",
    kind: "bar",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, (0.03 + d.length) / 2, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "two-hand",
    aperture: 0.028,
    length: d.length - 0.03,
  });
  return { success: true, value: builder.build(d.mass) };
}
