import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeValve } from "../../architecture/AutoMovieArchetypeValve";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IValveModel } from "./IValveModel";
import { VALVE_BANDS } from "./VALVE_BANDS";
import { VALVE_ESTIMATES as ESTIMATES } from "./VALVE_ESTIMATES";
import { VALVE_MODELS } from "./VALVE_MODELS";
import { VALVE_UNITS } from "./VALVE_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A gate valve on a pipe, opened and closed by its handwheel.
 *
 * The pipe runs along `X` lying on the floor, its axis a bore's radius up over
 * the origin; the valve's bonnet and stem rise along `+Y` to the handwheel,
 * which lies level at the valve's height open above the pipe's axis. It is one
 * of the maker's two valves read, whole: the model given, or one drawn from the
 * seed. `wheel` is the handwheel, a wheel turned about `+Y`; it states no
 * travel, since no source read gives its turns from open to closed.
 *
 * It rests on its iron pipe: steel on concrete (`AutoMovieArchetypeFriction`).
 *
 * @param params The model and any dimension the author fixes.
 * @param seed The seed that draws the model when it is not given and every
 *   dimension left free inside its band; absent, the first model and the
 *   middle of each band.
 * @returns The valve.
 * @throws {IAutoMovieArchetypeError} For a model the sheet does not list, or a
 *   fixed dimension outside its band.
 */
export function createValve(
  params: AutoMovieArchetypeValve.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeValve.Affordance,
  AutoMovieArchetypeValve.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeValve.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeValve.Dimension>(
      "valve",
      VALVE_UNITS,
      seed,
      params,
      errors,
    );
  const model: IValveModel = draw.model<AutoMovieArchetypeValve.Model>(
    "model",
    params.model,
    VALVE_MODELS,
  );
  const d: Record<AutoMovieArchetypeValve.Dimension, number> = {
    ...draw.dimensions(VALVE_BANDS),
    bore: model.figures.bore!,
    height: model.figures.height!,
    wheel: model.figures.wheel!,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeValve.Affordance,
    AutoMovieArchetypeValve.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: `gate valve ${model.name}`,
    draw,
  });
  const bore: number = d.bore;
  const axis: number = bore / 2;
  const height: number = axis + d.height;
  const radius: number = d.wheel / 2;
  const iron: string = "#4d5357";
  const run: number = ESTIMATES.run * d.height;
  builder.rod(
    "pipe",
    bore / 2,
    AutoMovieEngineVector3.create(-run, axis, 0),
    AutoMovieEngineVector3.create(run, axis, 0),
    {
      color: iron,
      surface: "steel",
    },
  );
  builder.rod(
    "bonnet",
    (ESTIMATES.body * bore) / 2,
    AutoMovieEngineVector3.create(0, axis, 0),
    AutoMovieEngineVector3.create(0, height / 2, 0),
    {
      color: iron,
    },
  );
  builder.rod(
    "stem",
    ESTIMATES.rim / 2,
    AutoMovieEngineVector3.create(0, height / 2, 0),
    AutoMovieEngineVector3.create(0, height, 0),
    {
      color: "#b9bec4",
    },
  );
  const side: number = radius * Math.SQRT1_2;
  const corners: readonly (readonly [number, number])[] = [
    [side, side],
    [-side, side],
    [-side, -side],
    [side, -side],
  ];
  for (let k: number = 0; k < 4; k++) {
    const [ax, az]: readonly [number, number] = corners[k]!;
    const [bx, bz]: readonly [number, number] = corners[(k + 1) % 4]!;
    builder.rod(
      `rim-${k + 1}`,
      ESTIMATES.rim / 2,
      AutoMovieEngineVector3.create(ax, height, az),
      AutoMovieEngineVector3.create(bx, height, bz),
      {
        color: "#c8102e",
      },
    );
  }
  builder.affordance({
    id: "wheel",
    kind: "wheel",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, 0),
    ),
    extent: null,
    grip: "power",
    radius,
  });
  return { success: true, value: builder.build(d.mass, { rests: "steel" }) };
}
