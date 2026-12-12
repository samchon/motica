import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeMagazine } from "../../weapons/AutoMovieArchetypeMagazine";
import { MAGAZINE_BANDS } from "./MAGAZINE_BANDS";
import { MAGAZINE_ROUNDS } from "./MAGAZINE_ROUNDS";
import { MAGAZINE_UNITS } from "./MAGAZINE_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** A detachable box magazine: a pistol's or a rifle's. */
export function createMagazineArchetype(
  params: AutoMovieArchetypeMagazine.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeMagazine.Affordance,
  AutoMovieArchetypeMagazine.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeMagazine.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeMagazine.Dimension>(
      "magazine",
      MAGAZINE_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeMagazine.Kind = params.kind;
  if (!Object.hasOwn(MAGAZINE_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, MAGAZINE_BANDS);
  const d: Record<AutoMovieArchetypeMagazine.Dimension, number> =
    draw.dimensions(MAGAZINE_BANDS[kind]);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeMagazine.Affordance,
    AutoMovieArchetypeMagazine.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: `${kind} magazine`,
    draw,
  });
  builder.box(
    "body",
    AutoMovieEngineVector3.create(d.width, d.length, d.depth),
    AutoMovieEngineVector3.create(0, d.length / 2, 0),
    {
      color: "#2c2f33",
    },
  );
  builder.affordance({
    id: "feed",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.length, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.length / 2, 0),
      AutoMovieEngineVector3.create(-1, 0, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: d.width,
    length: d.length,
  });
  builder.affordance({
    id: "base",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: d.width,
    depth: d.depth,
  });
  return {
    success: true,
    value: builder.build(
      d.mass +
        (params.loaded === true ? MAGAZINE_ROUNDS[kind] : 0),
    ),
  };
}
