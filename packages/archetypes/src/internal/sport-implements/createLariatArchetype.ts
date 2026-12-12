import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeLariat } from "../../sport/AutoMovieArchetypeLariat";
import { LARIAT_BANDS } from "./LARIAT_BANDS";
import { LARIAT_COIL } from "./LARIAT_COIL";
import { LARIAT_COIL_SLACK } from "./LARIAT_COIL_SLACK";
import { LARIAT_HONDO } from "./LARIAT_HONDO";
import { LARIAT_SEGMENTS } from "./LARIAT_SEGMENTS";
import { LARIAT_UNITS } from "./LARIAT_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A lariat, a roper's catch rope: a loop running through the hondo, the eye
 * tied at the rope's working end, the spoke from the hondo back to the swinging
 * hand, and the coiled tail the other hand holds with the reins.
 */
export function createLariatArchetype(
  params: AutoMovieArchetypeLariat.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLariat.Affordance,
  AutoMovieArchetypeLariat.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeLariat.Dimension> =
  new AutoMovieArchetypeDrawSession<AutoMovieArchetypeLariat.Dimension>(
    "lariat",
    LARIAT_UNITS,
    seed,
    params,
    errors,
  );
  const d: Record<AutoMovieArchetypeLariat.Dimension, number> = draw.dimensions(
    LARIAT_BANDS,
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
  AutoMovieArchetypeLariat.Affordance,
  AutoMovieArchetypeLariat.Dimension
> = new AutoMovieArchetypeBuilder({
  material: "fabric",
  id: params.id,
  name: "lariat",
  draw,
});
  const r: number = d.diameter / 2;
  function ring(id: string, centre: IAutoMovieVector3, radius: number): void {
    for (let k: number = 0; k < LARIAT_SEGMENTS; ++k) {
      const a: number = (2 * Math.PI * k) / LARIAT_SEGMENTS;
      const b: number = (2 * Math.PI * (k + 1)) / LARIAT_SEGMENTS;
      builder.rod(
        `${id}${k}`,
        r,
        AutoMovieEngineVector3.create(
          centre.x + radius * Math.sin(a),
          centre.y,
          centre.z + radius * Math.cos(a),
        ),
        AutoMovieEngineVector3.create(
          centre.x + radius * Math.sin(b),
          centre.y,
          centre.z + radius * Math.cos(b),
        ),
        { color: "#c9b48a" },
      );
    }
  }
  const loop: number = d.loop / 2;
  ring("loop", AutoMovieEngineVector3.create(0, r, 0), loop);
  builder.rod(
    "hondo",
    r * 1.5,
    AutoMovieEngineVector3.create(0, r, loop),
    AutoMovieEngineVector3.create(0, r, loop + LARIAT_HONDO),
    {
      color: "#b09a70",
    },
  );
  const hand: number = loop + LARIAT_HONDO + d.spoke;
  builder.rod(
    "spoke",
    r,
    AutoMovieEngineVector3.create(0, r, loop + LARIAT_HONDO),
    AutoMovieEngineVector3.create(0, r, hand),
    {
      color: "#c9b48a",
    },
  );
// The tail: what the loop and spoke leave of the length, in turns of the coil's radius beyond the hand.
  const used: number = Math.PI * d.loop + LARIAT_HONDO + d.spoke;
  const turns: number = Math.max(
    1,
    Math.round((d.length - used) / (2 * Math.PI * LARIAT_COIL)),
  );
  const coilCentre: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    r,
    hand + LARIAT_COIL_SLACK + LARIAT_COIL,
  );
  for (let t: number = 0; t < turns; ++t)
  ring(
    `coil${t}-`,
    AutoMovieEngineVector3.create(
      coilCentre.x,
      r + t * d.diameter,
      coilCentre.z,
    ),
    LARIAT_COIL,
  );
  builder.affordance({
    id: "spoke",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, r, hand),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "power",
    aperture: 2 * d.diameter,
    length: 0.1,
  });
  builder.affordance({
    id: "coils",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, r, coilCentre.z - LARIAT_COIL),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "power",
    aperture: 4 * d.diameter,
    length: 0.1,
  });
  builder.affordance({
    id: "hondo",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, r, loop),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "loop",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, r, 0),
    ),
    extent: null,
    width: d.loop,
  });
  return { success: true, value: builder.build(d.mass) };
}
