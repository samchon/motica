import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeUnevenBars } from "../../gym/AutoMovieArchetypeUnevenBars";
import { UNEVEN_BARS_BANDS } from "./UNEVEN_BARS_BANDS";
import { UNEVEN_BARS_UNITS } from "./UNEVEN_BARS_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Competition uneven bars at the chosen inner diagonal distance. */
export function createUnevenBarsArchetype(
  params: AutoMovieArchetypeUnevenBars.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeUnevenBars.Affordance,
  AutoMovieArchetypeUnevenBars.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeUnevenBars.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "unevenBars",
      UNEVEN_BARS_UNITS,
      seed,
      params,
      errors,
    );
  const values: Record<AutoMovieArchetypeUnevenBars.Dimension, number> =
    draw.dimensions(UNEVEN_BARS_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeUnevenBars.Affordance,
    AutoMovieArchetypeUnevenBars.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "wood",
    id: params.id,
    name: "uneven bars",
    draw,
  });
  const radius: number = values.diameter / 2;
  const half: number = values.length / 2;
  const heightDifference: number = values.highHeight - values.lowHeight;
  const centreDistance: number = values.diagonal + values.diameter;
  const separation: number = Math.sqrt(
    centreDistance ** 2 - heightDifference ** 2,
  );
  const post: number = 0.035;
  const base: number = 0.07;
  const ends = [
    ["right", -1.06],
    ["left", 1.06],
  ] as const;
  for (const [end, x] of ends)
    builder.box(
      `foot-${end}`,
      AutoMovieEngineVector3.create(0.14, base, separation + 0.55),
      AutoMovieEngineVector3.create(x, base / 2, 0),
      {
        color: "#535969",
      },
    );
  for (const [id, top, z] of [
    ["lowBar", values.lowHeight, -separation / 2],
    ["highBar", values.highHeight, separation / 2],
  ] as const) {
    const axisHeight: number = top - radius;
    builder.rod(
      id,
      radius,
      AutoMovieEngineVector3.create(-half, axisHeight, z),
      AutoMovieEngineVector3.create(half, axisHeight, z),
      {
        color: "#b8905d",
      },
    );
    for (const [end, x] of ends)
      builder.rod(
        `${id}-post-${end}`,
        post,
        AutoMovieEngineVector3.create(x, base, z),
        AutoMovieEngineVector3.create(x, axisHeight, z),
        {
          color: "#8a9399",
        },
      );
    builder.affordance({
      id,
      kind: "bar",
      extent: null,
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, axisHeight, z),
      ),
      length: values.length,
      aperture: values.diameter,
      symmetry: "round",
    });
  }
  return { success: true, value: builder.build(values.mass) };
}
