import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeBar } from "../../architecture/AutoMovieArchetypeBar";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { BAR_BANDS } from "./BAR_BANDS";
import { BAR_GAP } from "./BAR_GAP";
import { BAR_UNITS } from "./BAR_UNITS";
import { BAR_WALLS } from "./BAR_WALLS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A horizontal bar a person holds or hangs from: a high bar on two posts, a
 * grab bar on a wall, or a level rail on posts.
 */
export function createBarArchetype(
  params: AutoMovieArchetypeBar.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBar.Affordance,
  AutoMovieArchetypeBar.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBar.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBar.Dimension>(
      "bar",
      BAR_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeBar.Kind = params.kind;
  if (!Object.hasOwn(BAR_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, BAR_BANDS);
  const wall: Readonly<
    Partial<Record<AutoMovieArchetypeBar.Dimension, number>>
  > = draw.model<AutoMovieArchetypeBar.Wall>(
    "wall",
    params.wall,
    BAR_WALLS[kind],
  ).figures;
  const d: Partial<Record<AutoMovieArchetypeBar.Dimension, number>> = {
    ...draw.dimensions(
      BAR_BANDS[kind],
      BAR_BANDS,
    ),
    ...wall,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const radius: number = d.diameter! / 2;

  // A high bar's height is its upper edge by the norm; the others' is the top of the gripping surface.
  const y: number = d.height! - radius;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeBar.Affordance,
    AutoMovieArchetypeBar.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name:
      kind === "high" ? "high bar" : kind === "grab" ? "grab bar" : "rail",
    draw,
  });
  builder.rod(
    "bar",
    radius,
    AutoMovieEngineVector3.create(-d.length! / 2, y, 0),
    AutoMovieEngineVector3.create(d.length! / 2, y, 0),
    { color: "#8a8d91" },
  );
  for (const side of [1, -1] as const) {
    const x: number = (side * d.length!) / 2;
    builder.rod(
      side === 1 ? "support-left" : "support-right",
      kind === "grab" ? radius : 0.025,
      AutoMovieEngineVector3.create(x, y, 0),
      kind === "grab"
        ? AutoMovieEngineVector3.create(x, y, -BAR_GAP - radius)
        : AutoMovieEngineVector3.create(x, 0, 0),
      { color: "#55595f" },
    );
  }
  builder.affordance({
    id: "bar",
    kind: "bar",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, y, 0),
    ),
    extent: null,
    grip: "power",
    aperture: d.diameter!,
    length: d.length!,
  });
  return { success: true, value: builder.build(d.mass!) };
}
