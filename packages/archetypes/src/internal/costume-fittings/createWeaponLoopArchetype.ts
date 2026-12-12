import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeWeaponLoop } from "../../weapons/AutoMovieArchetypeWeaponLoop";
import type { IWeaponLoopModel } from "./IWeaponLoopModel";
import { WEAPON_LOOP_BANDS } from "./WEAPON_LOOP_BANDS";
import { WEAPON_LOOP_MODELS } from "./WEAPON_LOOP_MODELS";
import { WEAPON_LOOP_STRAP } from "./WEAPON_LOOP_STRAP";
import { WEAPON_LOOP_UNITS } from "./WEAPON_LOOP_UNITS";
import { WEAPON_LOOP_WALL } from "./WEAPON_LOOP_WALL";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A carrier worn on the body (`IHumanProp.worn`) for a club: a belt loop a
 * baton hangs through, or a back sleeve a bat stands in.
 */
export function createWeaponLoopArchetype(
  params: AutoMovieArchetypeWeaponLoop.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeWeaponLoop.Affordance,
  AutoMovieArchetypeWeaponLoop.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeWeaponLoop.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeWeaponLoop.Dimension>(
      "weaponLoop",
      WEAPON_LOOP_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeWeaponLoop.Kind = params.kind;
  // A belt loop's ring is one of the three read rings whole; a back sleeve has no read model, its bands.
  if (!Object.hasOwn(WEAPON_LOOP_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, WEAPON_LOOP_BANDS);
  const model: IWeaponLoopModel =
    draw.model<AutoMovieArchetypeWeaponLoop.Model>(
      "model",
      params.model,
      WEAPON_LOOP_MODELS[kind],
    );
  const d: Partial<Record<AutoMovieArchetypeWeaponLoop.Dimension, number>> = {
    ...draw.dimensions(WEAPON_LOOP_BANDS[kind], WEAPON_LOOP_BANDS),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeWeaponLoop.Affordance,
    AutoMovieArchetypeWeaponLoop.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "leather",
    id: params.id,
    name: kind === "belt" ? "belt loop" : "back sleeve",
    draw,
  });
  const half: number = (d.aperture! + WEAPON_LOOP_WALL) / 2;
  const span: number = d.aperture! + 2 * WEAPON_LOOP_WALL;
  for (const [id, size, at] of [
    [
      "wallFront",
      AutoMovieEngineVector3.create(span, d.length!, WEAPON_LOOP_WALL),
      AutoMovieEngineVector3.create(0, d.length! / 2, half),
    ],
    [
      "wallBack",
      AutoMovieEngineVector3.create(span, d.length!, WEAPON_LOOP_WALL),
      AutoMovieEngineVector3.create(0, d.length! / 2, -half),
    ],
    [
      "wallLeft",
      AutoMovieEngineVector3.create(WEAPON_LOOP_WALL, d.length!, d.aperture!),
      AutoMovieEngineVector3.create(half, d.length! / 2, 0),
    ],
    [
      "wallRight",
      AutoMovieEngineVector3.create(WEAPON_LOOP_WALL, d.length!, d.aperture!),
      AutoMovieEngineVector3.create(-half, d.length! / 2, 0),
    ],
  ] as const)
    builder.box(id, size, at, { color: "#3a2a1e" });
  // The strap toward the wearer: up to the belt over a loop, along the
  // middle of a sleeve.
  const strap: number = WEAPON_LOOP_STRAP[kind];
  const side: number = -(span / 2 + WEAPON_LOOP_WALL / 2);
  const middle: number =
    kind === "belt" ? d.length! + strap / 2 : d.length! / 2;
  builder.box(
    "strap",
    AutoMovieEngineVector3.create(WEAPON_LOOP_WALL, strap, 0.04),
    AutoMovieEngineVector3.create(side, middle, 0),
    {
      color: "#3a2a1e",
    },
  );
  builder.affordance({
    id: "socket",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.length!, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "belt",
    kind: "hook",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(
        side - WEAPON_LOOP_WALL / 2,
        kind === "belt" ? d.length! + strap : middle,
        0,
      ),
      AutoMovieEngineVector3.create(-1, 0, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass!) };
}
