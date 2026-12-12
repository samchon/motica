import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeKerb } from "../../architecture/AutoMovieArchetypeKerb";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { KERB_BANDS } from "./KERB_BANDS";
import { KERB_UNITS } from "./KERB_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * A single raised step a foot goes up or over: a road kerb or a free-standing
 * step.
 *
 * It stands on the ground centred on `X` with its back face at the origin's `Z`
 * and its front face toward `+Z`, the side it is approached from, its top at
 * the drawn height. `top` is the top face, facing up, where a foot lands;
 * `edge` the top's front edge, along `+X` with `+Y` up and `+Z` out of the face
 * below, which a foot clears going up or a stepping-over act clears going
 * across.
 *
 * @param params The kind and any dimension the author fixes.
 * @param seed The seed that draws every dimension left free inside its band;
 *   absent, each takes the middle of its band.
 * @returns The kerb or step.
 * @throws {IAutoMovieArchetypeError} For a fixed dimension outside its band.
 */
export function createKerb(
  params: AutoMovieArchetypeKerb.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeKerb.Affordance,
  AutoMovieArchetypeKerb.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeKerb.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeKerb.Dimension>(
      "kerb",
      KERB_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeKerb.Kind = params.kind;
  if (!Object.hasOwn(KERB_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, KERB_BANDS);
  const d: Record<AutoMovieArchetypeKerb.Dimension, number> = draw.dimensions(
    KERB_BANDS[kind],
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeKerb.Affordance,
    AutoMovieArchetypeKerb.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "concrete",
    id: params.id,
    name: kind,
    draw,
  });
  builder.box(
    kind,
    AutoMovieEngineVector3.create(d.length, d.height, d.depth),
    AutoMovieEngineVector3.create(0, d.height / 2, d.depth / 2),
    { color: kind === "kerb" ? "#9a9a96" : "#b8b2a7" },
  );
  builder.affordance({
    id: "top",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.height, d.depth / 2),
    ),
    extent: null,
    width: d.length,
    depth: d.depth,
  });
  builder.affordance({
    id: "edge",
    kind: "ledge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.height, d.depth),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    length: d.length,
  });
  return { success: true, value: builder.build(d.mass) };
}
