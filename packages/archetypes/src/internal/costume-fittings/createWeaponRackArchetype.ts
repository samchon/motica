import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeWeaponRack } from "../../weapons/AutoMovieArchetypeWeaponRack";
import type { IWeaponRackModel } from "./IWeaponRackModel";
import { WEAPON_RACK_BANDS } from "./WEAPON_RACK_BANDS";
import { WEAPON_RACK_BASE } from "./WEAPON_RACK_BASE";
import { WEAPON_RACK_MODELS } from "./WEAPON_RACK_MODELS";
import { WEAPON_RACK_POST } from "./WEAPON_RACK_POST";
import { WEAPON_RACK_SLOTS } from "./WEAPON_RACK_SLOTS";
import { WEAPON_RACK_UNITS } from "./WEAPON_RACK_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A floor weapon rack: a base with a row of slots and a top rail with a notch
 * over each, where swords, clubs and bats stand upright.
 */
export function createWeaponRackArchetype(
  params: AutoMovieArchetypeWeaponRack.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeWeaponRack.Affordance,
  AutoMovieArchetypeWeaponRack.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeWeaponRack.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeWeaponRack.Dimension>(
      "weaponRack",
      WEAPON_RACK_UNITS,
      seed,
      params,
      errors,
    );
  // The rack is one of the two read stands whole; only its unread mass is drawn.
  const model: IWeaponRackModel =
    draw.model<AutoMovieArchetypeWeaponRack.Model>(
      "model",
      params.model,
      WEAPON_RACK_MODELS,
    );
  const d: Partial<Record<AutoMovieArchetypeWeaponRack.Dimension, number>> = {
    ...draw.dimensions(WEAPON_RACK_BANDS),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeWeaponRack.Affordance,
    AutoMovieArchetypeWeaponRack.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "wood",
    id: params.id,
    name: "weapon rack",
    draw,
  });
  const half: number = d.width! / 2;
  builder.box(
    "base",
    AutoMovieEngineVector3.create(d.width!, WEAPON_RACK_BASE, d.depth!),
    AutoMovieEngineVector3.create(0, WEAPON_RACK_BASE / 2, 0),
    {
      color: "#5a3e2b",
    },
  );
  for (const [id, x] of [
    ["leftPost", -half + WEAPON_RACK_POST / 2],
    ["rightPost", half - WEAPON_RACK_POST / 2],
  ] as const)
    builder.rod(
      id,
      WEAPON_RACK_POST / 2,
      AutoMovieEngineVector3.create(x, WEAPON_RACK_BASE, 0),
      AutoMovieEngineVector3.create(x, d.height!, 0),
      {
        color: "#5a3e2b",
      },
    );
  builder.box(
    "rail",
    AutoMovieEngineVector3.create(d.width!, WEAPON_RACK_POST, WEAPON_RACK_POST),
    AutoMovieEngineVector3.create(0, d.height! - WEAPON_RACK_POST / 2, 0),
    {
      color: "#5a3e2b",
    },
  );
  const inner: number = d.width! - 2 * WEAPON_RACK_POST;
  for (const [slot, rail, k] of [
    ["slot1", "rail1", 0],
    ["slot2", "rail2", 1],
    ["slot3", "rail3", 2],
    ["slot4", "rail4", 3],
    ["slot5", "rail5", 4],
    ["slot6", "rail6", 5],
  ] as const) {
    const x: number =
      -inner / 2 + (inner * (k + 0.5)) / WEAPON_RACK_SLOTS;
    builder.affordance({
      id: slot,
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(x, WEAPON_RACK_BASE, 0),
      ),
      extent: null,
      width: inner / WEAPON_RACK_SLOTS,
      depth: d.depth!,
    });
    builder.affordance({
      id: rail,
      kind: "surface",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(
          x,
          d.height! - WEAPON_RACK_POST / 2,
          WEAPON_RACK_POST / 2,
        ),
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
    });
  }
  return { success: true, value: builder.build(d.mass!) };
}
