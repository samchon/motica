import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeBarrel } from "../../furniture/AutoMovieArchetypeBarrel";
import { BARREL_BANDS } from "./BARREL_BANDS";
import { BARREL_DRUMS } from "./BARREL_DRUMS";
import { BARREL_NAMES as NAMES } from "./BARREL_NAMES";
import { BARREL_SIDES as SIDES } from "./BARREL_SIDES";
import { BARREL_UNITS } from "./BARREL_UNITS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build an upright empty barrel with its axis along model `+Y`. */
export function createBarrelArchetype(
  params: AutoMovieArchetypeBarrel.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBarrel.Affordance,
  AutoMovieArchetypeBarrel.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBarrel.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBarrel.Dimension>(
      "barrel",
      BARREL_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeBarrel.Kind = params.kind;
  if (!Object.hasOwn(BARREL_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, BARREL_BANDS);
  const drum: Readonly<
    Partial<Record<AutoMovieArchetypeBarrel.Dimension, number>>
  > = draw.model<AutoMovieArchetypeBarrel.Drum>(
    "model",
    params.model,
    BARREL_DRUMS[kind],
  ).figures;
  const d: Partial<Record<AutoMovieArchetypeBarrel.Dimension, number>> = {
    ...draw.dimensions(
      BARREL_BANDS[kind],
      BARREL_BANDS,
    ),
    ...drum,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const radius: number = d.diameter! / 2;
  const height: number = d.height!;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeBarrel.Affordance,
    AutoMovieArchetypeBarrel.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: NAMES[kind],
    draw,
  });
  builder.rod(
    kind,
    radius,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, height, 0),
    { color: kind === "keg" ? "#b9bec4" : "#4a6b8a", surface: "steel" },
  );
  for (const [id, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const)
    builder.affordance({
      id,
      kind: "handle",
      symmetry: "none",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(sign * radius, height, 0),
        AutoMovieEngineVector3.create(sign, 0, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      grip: "two-hand",
    });
  const outline: IAutoMovieVector3[] = [];
  for (let k: number = 0; k < SIDES; k++) {
    const angle: number = (2 * Math.PI * k) / SIDES;
    outline.push(
      AutoMovieEngineVector3.create(
        radius * Math.cos(angle),
        0,
        radius * Math.sin(angle),
      ),
    );
  }
  builder.affordance({
    id: "top",
    kind: "stack-top",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, 0),
    ),
    extent: outline,
  });
  return { success: true, value: builder.build(d.mass!, { rests: "steel" }) };
}
