import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeFireRing } from "../../nature/AutoMovieArchetypeFireRing";
import { FIRE_RING_BANDS } from "./FIRE_RING_BANDS";
import { FIRE_RING_SEGMENTS } from "./FIRE_RING_SEGMENTS";
import { FIRE_RING_UNITS } from "./FIRE_RING_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** A campground fire ring: a steel band standing on the ground round a fire. */
export function createFireRingArchetype(
  params: AutoMovieArchetypeFireRing.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeFireRing.Affordance,
  AutoMovieArchetypeFireRing.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeFireRing.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeFireRing.Dimension>(
      "fireRing",
      FIRE_RING_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeFireRing.Kind = params.kind;
  if (!Object.hasOwn(FIRE_RING_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, FIRE_RING_BANDS);
  const d: Record<AutoMovieArchetypeFireRing.Dimension, number> =
    draw.dimensions(FIRE_RING_BANDS[kind]);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeFireRing.Affordance,
    AutoMovieArchetypeFireRing.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: "fire ring",
    draw,
  });

  // Each plate's outer face is tangent to the outside circle, so the ring measures the read diameter across opposite plates.
  const outside: number = d.diameter / 2;
  const chord: number =
    2 * outside * Math.tan(Math.PI / FIRE_RING_SEGMENTS);
  const middle: number = outside - d.wall / 2;
  for (let k: number = 0; k < FIRE_RING_SEGMENTS; ++k) {
    const angle: number =
      (2 * Math.PI * k) / FIRE_RING_SEGMENTS;
    builder.box(
      `plate${k}`,
      AutoMovieEngineVector3.create(chord, d.height, d.wall),
      AutoMovieEngineVector3.create(
        middle * Math.sin(angle),
        d.height / 2,
        middle * Math.cos(angle),
      ),
      {
        color: "#3a3a3a",
        surface: "steel",
        rotation: {
          x: 0,
          y: Math.sin(angle / 2),
          z: 0,
          w: Math.cos(angle / 2),
        },
      },
    );
  }
  builder.affordance({
    id: "rim",
    kind: "ledge",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.height, middle),
    ),
    extent: null,
  });
  builder.affordance({
    id: "fire",
    kind: "socket",
    direction: "along",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
