import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRack } from "../../gym/AutoMovieArchetypeRack";
import { RACK_BANDS } from "./RACK_BANDS";
import { RACK_HOOK } from "./RACK_HOOK";
import { RACK_LIP } from "./RACK_LIP";
import { RACK_POST } from "./RACK_POST";
import { RACK_SEAT } from "./RACK_SEAT";
import { RACK_UNITS } from "./RACK_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * A squat rack: two uprights, each with a hook a barbell rests on.
 *
 * It stands on the floor with the middle of its footprint at the origin, the
 * uprights on either side of `X`, the hooks reaching toward `-Z`, where the
 * lifter stands. `rest` is the place between the two hooks where the bar's
 * middle lies, on the bar's axis, with `+Y` up.
 *
 * @param params The kind and any dimension the author fixes.
 * @param seed The seed that draws every dimension left free inside its band;
 *   absent, each takes the middle of its band.
 * @returns The rack.
 * @throws {IAutoMovieArchetypeError} For a fixed dimension outside its band.
 */
export function createRack(
  params: AutoMovieArchetypeRack.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRack.Affordance,
  AutoMovieArchetypeRack.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeRack.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeRack.Dimension>(
      "rack",
      RACK_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeRack.Kind = params.kind ?? "squat";
  if (!Object.hasOwn(RACK_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, RACK_BANDS);
  const d: Record<AutoMovieArchetypeRack.Dimension, number> =
    draw.dimensions(RACK_BANDS[kind], RACK_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const half: number = d.width / 2;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeRack.Affordance,
    AutoMovieArchetypeRack.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: "squat rack",
    draw,
  });
  for (const side of [1, -1] as const) {
    const name: string = side === 1 ? "left" : "right";
    builder.box(
      `upright-${name}`,
      AutoMovieEngineVector3.create(RACK_POST, d.height, RACK_POST),
      AutoMovieEngineVector3.create(side * half, d.height / 2, 0),
      { color: "#5a5f66" },
    );
    builder.box(
      `hook-${name}`,
      AutoMovieEngineVector3.create(RACK_POST, RACK_LIP, RACK_HOOK),
      AutoMovieEngineVector3.create(
        side * half,
        d.rest - RACK_SEAT - RACK_LIP / 2,
        -(RACK_POST + RACK_HOOK) / 2,
      ),
      { color: "#b8bcc2" },
    );
  }
  builder.affordance({
    id: "rest",
    kind: "ledge",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.rest, -(RACK_POST + RACK_HOOK) / 2),
    ),
    extent: null,
    width: d.width,
    depth: RACK_HOOK,
  });
  return { success: true, value: builder.build(d.mass) };
}
