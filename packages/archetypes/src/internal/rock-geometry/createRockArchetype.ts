import {
  AutoMovieEngineRandom,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRock } from "../../nature/AutoMovieArchetypeRock";
import { ROCK_BANDS } from "./ROCK_BANDS";
import { ROCK_UNITS } from "./ROCK_UNITS";
import { irregularRockForm } from "./irregularRockForm";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * A loose stone: a cobble a hand picks up, or a boulder a person sits on, hides
 * behind or climbs.
 */
export function createRockArchetype(
  params: AutoMovieArchetypeRock.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRock.Affordance,
  AutoMovieArchetypeRock.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeRock.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeRock.Dimension>(
      "rock",
      ROCK_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeRock.Kind = params.kind;
  if (!Object.hasOwn(ROCK_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, ROCK_BANDS);
  const d: Record<AutoMovieArchetypeRock.Dimension, number> =
    draw.dimensions(ROCK_BANDS[kind]);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeRock.Affordance,
    AutoMovieArchetypeRock.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "stone",
    id: params.id,
    name: kind,
    draw,
  });
  const r: number = d.diameter / 2;
  const look: ICreateLook = {
    color: "#7d7a74",
    surface: "stone",
  };
  let grip: IAutoMovieVector3 = AutoMovieEngineVector3.create(0, r, 0);
  let top: IAutoMovieVector3 = AutoMovieEngineVector3.create(0, d.diameter, 0);
  let side: IAutoMovieVector3 = AutoMovieEngineVector3.create(0, r, r);
  let volume: number = (Math.PI / 6) * d.diameter ** 3;
  const shape: AutoMovieArchetypeRock.Form = params.form ?? "irregular";
  if (shape === "irregular") {
    const form: ReturnType<typeof irregularRockForm> = irregularRockForm(
      AutoMovieEngineRandom.deriveSeed(
        AutoMovieEngineRandom.deriveSeed(
          String(seed ?? 0),
          "archetype",
          "rock",
        ),
        "form",
      ),
      d.diameter,
    );
    builder.convex(
      "stone",
      form.cell,
      AutoMovieEngineVector3.create(0, 0, 0),
      look,
    );
    grip = form.cell.centroid;
    top = form.top;
    side = form.side;
    volume = form.cell.volume;
  } else builder.ball("stone", r, AutoMovieEngineVector3.create(0, r, 0), look);
  if (kind === "cobble")
    builder.affordance({
      id: "grip",
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        grip,
        AutoMovieEngineVector3.create(-1, 0, 0),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      grip: "power",
      aperture: d.diameter,
    });
  else {
    builder.affordance({
      id: "top",
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(top),
      extent: null,
    });
    builder.affordance({
      id: "side",
      kind: "surface",
      frame: AutoMovieArchetypeFrame.facing(
        side,
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
    });
  }

  // Its mass: its volume times its specific gravity times water's 1000 kg per cubic metre.
  return { success: true, value: builder.build(volume * d.gravity * 1000, { rests: "stone" }) };
}

interface ICreateLook {
  color: string;
  surface: "stone";
}
