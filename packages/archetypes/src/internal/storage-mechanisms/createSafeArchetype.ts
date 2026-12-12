import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeSafe } from "../../furniture/AutoMovieArchetypeSafe";
import { SAFE_BANDS } from "./SAFE_BANDS";
import { SAFE_UNITS } from "./SAFE_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build a closed steel safe with its back at model Z zero. */
export function createSafeArchetype(
  params: AutoMovieArchetypeSafe.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSafe.Affordance,
  AutoMovieArchetypeSafe.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeSafe.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeSafe.Dimension>(
      "safe",
      SAFE_UNITS,
      seed,
      params,
      errors,
    );
  const s: number = (params.hinge ?? "right") === "right" ? 1 : -1;
  const d: Record<AutoMovieArchetypeSafe.Dimension, number> =
    draw.dimensions(SAFE_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeSafe.Affordance,
    AutoMovieArchetypeSafe.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: "gun safe",
    draw,
  });
  const steel: string = "#2f3236";
  const door: number = d.door;
  const back: number = d.depth - door;
  const front: number = d.depth - door / 2;
  const middle: number = d.height / 2;
  const stile: number = (d.width - d.clearWidth) / 2;
  const rail: number = (d.height - d.clearHeight) / 2;
  const options: AutoMovieArchetypeBuilder.IOptions = {
    color: steel,
    surface: "steel",
  };
  builder.box(
    "body",
    AutoMovieEngineVector3.create(d.width, d.height, back),
    AutoMovieEngineVector3.create(0, middle, back / 2),
    options,
  );
  for (const [id, sign] of [
    ["stile-left", 1],
    ["stile-right", -1],
  ] satisfies [string, number][])
    builder.box(
      id,
      AutoMovieEngineVector3.create(stile, d.height, door),
      AutoMovieEngineVector3.create(
        (sign * (d.width - stile)) / 2,
        middle,
        front,
      ),
      options,
    );
  for (const [id, y] of [
    ["rail-top", d.height - rail / 2],
    ["rail-bottom", rail / 2],
  ] satisfies [string, number][])
    builder.box(
      id,
      AutoMovieEngineVector3.create(d.clearWidth, rail, door),
      AutoMovieEngineVector3.create(0, y, front),
      options,
    );
  builder.box(
    "door",
    AutoMovieEngineVector3.create(d.clearWidth, d.clearHeight, door),
    AutoMovieEngineVector3.create(0, middle, front),
    {
      color: "#3a3e43",
    },
  );
  builder.affordance({
    id: "door",
    kind: "hinge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create((s * d.clearWidth) / 2, middle, d.depth),
      AutoMovieEngineVector3.create(0, s, 0),
      AutoMovieEngineVector3.create(-s, 0, 0),
    ),
    extent: null,
    parts: ["door"],
  });
  return { success: true, value: builder.build(d.mass, { rests: "steel" }) };
}
