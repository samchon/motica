import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeTent } from "../../nature/AutoMovieArchetypeTent";
import { TENT_BANDS } from "./TENT_BANDS";
import { TENT_SLAB } from "./TENT_SLAB";
import { TENT_UNITS } from "./TENT_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * A relief family tent: UNHCR's eco-design family tent, a ridge tent with a
 * vestibule at each end.
 */
export function createTentArchetype(
  params: AutoMovieArchetypeTent.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeTent.Affordance,
  AutoMovieArchetypeTent.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeTent.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeTent.Dimension>(
      "tent",
      TENT_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeTent.Kind = params.kind;
  if (!Object.hasOwn(TENT_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, TENT_BANDS);
  const d: Record<AutoMovieArchetypeTent.Dimension, number> = draw.dimensions(
    TENT_BANDS[kind],
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeTent.Affordance,
    AutoMovieArchetypeTent.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "soft",
    id: params.id,
    name: "relief family tent",
    draw,
  });
  const canvas: string = "#c9c2a8";

  // The side walls' box, and the roof's two slabs from the walls' tops up to the ridge.
  const half: number = d.width / 2;
  builder.box(
    "walls",
    AutoMovieEngineVector3.create(d.width, d.wall, d.ridge),
    AutoMovieEngineVector3.create(0, d.wall / 2, 0),
    {
      color: canvas,
    },
  );
  const rise: number = d.centre - d.wall;
  const slope: number = Math.hypot(half, rise);
  const tilt: number = Math.atan2(rise, half);
  const thick: number = d.width * TENT_SLAB;
  for (const [id, sign] of [
    ["roofLeft", 1],
    ["roofRight", -1],
  ] as const)
    builder.box(
      id,
      AutoMovieEngineVector3.create(slope, thick, d.ridge),
      AutoMovieEngineVector3.create((sign * half) / 2, d.wall + rise / 2, 0),
      {
        color: canvas,
        rotation: {
          x: 0,
          y: 0,
          z: Math.sin((-sign * tilt) / 2),
          w: Math.cos((-sign * tilt) / 2),
        },
      },
    );

  // A vestibule at each end, out to half the base length, as high as the outer door.
  const reach: number = (d.base - d.ridge) / 2;
  for (const [id, sign] of [
    ["vestibuleFront", 1],
    ["vestibuleBack", -1],
  ] as const)
    builder.box(
      id,
      AutoMovieEngineVector3.create(d.endWidth, d.door, reach),
      AutoMovieEngineVector3.create(
        0,
        d.door / 2,
        sign * (d.ridge / 2 + reach / 2),
      ),
      { color: canvas },
    );

  // The doors: the outer ones at the vestibules' ends, the inner ones at the frame's ends.
  for (const [id, z, width, height] of [
    ["frontDoor", d.base / 2, d.doorWidth, d.door],
    ["backDoor", -d.base / 2, d.doorWidth, d.door],
    ["frontInnerDoor", d.ridge / 2, d.innerWidth, d.innerHeight],
    ["backInnerDoor", -d.ridge / 2, d.innerWidth, d.innerHeight],
  ] as const)
    builder.affordance({
      id,
      kind: "aperture",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, 0, z),
      ),
      extent: null,
      width,
      height,
    });
  return { success: true, value: builder.build(d.mass) };
}
