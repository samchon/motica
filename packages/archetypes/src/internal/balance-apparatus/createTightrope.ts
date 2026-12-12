import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeTightrope } from "../../gym/AutoMovieArchetypeTightrope";
import { TIGHTROPE_BANDS } from "./TIGHTROPE_BANDS";
import { TIGHTROPE_POST } from "./TIGHTROPE_POST";
import { TIGHTROPE_UNITS } from "./TIGHTROPE_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A tightrope or slackline: a wire stretched level between two anchor posts.
 *
 * It stands on the floor with the middle of its span at the origin, the wire
 * along `X`. `bar` is the wire's middle, on its axis, `+Y` up: a walker stands
 * on it anywhere along its length (`lineWalk`, which also takes the sag its
 * load gives it).
 *
 * @param params Any dimension the author fixes.
 * @param seed The seed that draws every dimension left free inside its band;
 *   absent, each takes the middle of its band.
 * @returns The rope.
 * @throws {IAutoMovieArchetypeError} For a fixed dimension outside its band.
 */
export function createTightrope(
  params: AutoMovieArchetypeTightrope.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeTightrope.Affordance,
  AutoMovieArchetypeTightrope.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeTightrope.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeTightrope.Dimension>(
      "tightrope",
      TIGHTROPE_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeTightrope.Dimension, number> =
    draw.dimensions(TIGHTROPE_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const half: number = d.span / 2;
  const height: number = d.height;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeTightrope.Affordance,
    AutoMovieArchetypeTightrope.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: "tightrope",
    draw,
  });
  builder.rod(
    "wire",
    d.diameter / 2,
    AutoMovieEngineVector3.create(-half, height, 0),
    AutoMovieEngineVector3.create(half, height, 0),
    { color: "#c8c3b8" },
  );
  for (const side of [1, -1] as const)
    builder.rod(
      side === 1 ? "post-left" : "post-right",
      TIGHTROPE_POST,
      AutoMovieEngineVector3.create(side * (half + TIGHTROPE_POST), 0, 0),
      AutoMovieEngineVector3.create(
        side * (half + TIGHTROPE_POST),
        height + 0.1,
        0,
      ),
      { color: "#6b5a46" },
    );
  builder.affordance({
    id: "bar",
    kind: "bar",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, 0),
    ),
    extent: null,
    length: d.span,
    aperture: d.diameter,
  });
  return { success: true, value: builder.build(d.mass) };
}
