import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeFingerRing } from "../../props/AutoMovieArchetypeFingerRing";
import { FINGER_RING_BANDS } from "./FINGER_RING_BANDS";
import { FINGER_RING_PIECES } from "./FINGER_RING_PIECES";
import { FINGER_RING_UNITS } from "./FINGER_RING_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build a plain ring centred in the model XY plane. */
export function createFingerRingArchetype(
  params: AutoMovieArchetypeFingerRing.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeFingerRing.Affordance,
  AutoMovieArchetypeFingerRing.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeFingerRing.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeFingerRing.Dimension>(
      "fingerRing",
      FINGER_RING_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeFingerRing.Dimension, number> =
    draw.dimensions(FINGER_RING_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeFingerRing.Affordance,
    AutoMovieArchetypeFingerRing.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: "finger ring",
    draw,
  });

  // The band's centreline: the inner circle's radius plus half the wire.
  const radius: number = d.circumference / (2 * Math.PI) + d.wire / 2;
  function at(k: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.create(
      radius * Math.sin((2 * Math.PI * k) / FINGER_RING_PIECES),
      radius * Math.cos((2 * Math.PI * k) / FINGER_RING_PIECES),
      0,
    );
  }
  for (let k: number = 0; k < FINGER_RING_PIECES; ++k)
    builder.rod(`band${k}`, d.wire / 2, at(k), at(k + 1), {
      color: "#d4af37",
    });
  builder.affordance({
    id: "wear",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    depth: d.wire,
  });
  builder.affordance({
    id: "hold",
    kind: "handle",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, radius, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "precision",
    aperture: d.wire,
  });
  return { success: true, value: builder.build(d.mass) };
}
