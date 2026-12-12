import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeLongGun } from "../../weapons/AutoMovieArchetypeLongGun";
import { LONG_GUN_BANDS } from "../firearm-geometry/LONG_GUN_BANDS";
import { LONG_GUN_MODELS } from "../firearm-geometry/LONG_GUN_MODELS";
import { LONG_GUN_FORE_END } from "./LONG_GUN_FORE_END";
import { LONG_GUN_NAMES } from "./LONG_GUN_NAMES";
import { LONG_GUN_TRIGGER } from "./LONG_GUN_TRIGGER";
import { LONG_GUN_UNITS } from "./LONG_GUN_UNITS";
import { boltLongGunLock } from "./boltLongGunLock";
import { leverLongGunLock } from "./leverLongGunLock";
import { musketLongGunLock } from "./musketLongGunLock";
import { swellLongGunLock } from "./swellLongGunLock";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A long gun as a film prop: a carbine with a sliding stock, a pump shotgun, a
 * flintlock musket, a bolt-action rifle or a lever action.
 */
export function createLongGunArchetype(
  params: AutoMovieArchetypeLongGun.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLongGun.Affordance,
  AutoMovieArchetypeLongGun.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeLongGun.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeLongGun.Dimension>(
      "longGun",
      LONG_GUN_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeLongGun.Kind = params.kind;
  // A carbine is one of Colt's three, each weighed whole; a shotgun has one read model, its bands.
  if (!Object.hasOwn(LONG_GUN_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, LONG_GUN_BANDS);
  const model: AutoMovieArchetypeDrawSession.IModel<
    AutoMovieArchetypeLongGun.Model,
    AutoMovieArchetypeLongGun.Dimension
  > =
    draw.model<AutoMovieArchetypeLongGun.Model>(
      "model",
      params.model,
      LONG_GUN_MODELS[kind],
    );
  const d: Partial<Record<AutoMovieArchetypeLongGun.Dimension, number>> = {
    ...draw.dimensions(LONG_GUN_BANDS[kind], LONG_GUN_BANDS),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeLongGun.Affordance,
    AutoMovieArchetypeLongGun.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: LONG_GUN_NAMES[kind],
    draw,
  });
  const steel: string = "#2c2f33";
  const pull: number = d.lengthOfPull!;
  const breech: number = d.length! - d.barrel!;
  const hand: number = LONG_GUN_FORE_END / 2;
  // The supporting hand: a musket's at the swell, as the 1764 drill holds it (`LongGunLock.swell`); a modern gun's under the middle of its barrel.
  const fore: number =
    kind === "musket" ? swellLongGunLock(d) : breech + d.barrel! * 0.45;

  // Where the stock ends, behind the grip by the room a hand and its mark take: picture only.
  const neck: number = pull - 0.175;

  // Butt to muzzle: the stock, the neck that joins it to the receiver, the receiver over the trigger, the barrel and the fore-end round it.
  builder.box(
    "stock",
    AutoMovieEngineVector3.create(0.04, 0.11, neck),
    AutoMovieEngineVector3.create(0, -0.035, neck / 2),
    {
      color: steel,
      density: 0.5,
    },
  );

  // A carbine's neck is its fixed buffer tube, reaching back far enough to stay inside the stock at full travel; a shotgun's is the wrist of its fixed stock.
  builder.rod(
    kind === "carbine" ? "buffer-tube" : "wrist",
    0.015,
    AutoMovieEngineVector3.create(
      0,
      0,
      kind === "carbine" ? neck - d.travel! - 0.012 : neck - 0.02,
    ),
    AutoMovieEngineVector3.create(0, 0, pull - 0.08),
    { color: steel },
  );
  builder.box(
    "receiver",
    AutoMovieEngineVector3.create(0.045, 0.07, breech - pull + 0.1),
    AutoMovieEngineVector3.create(0, 0, (pull - 0.1 + breech) / 2),
    { color: steel },
  );
  builder.rod(
    "barrel",
    0.011,
    AutoMovieEngineVector3.create(0, 0, breech),
    AutoMovieEngineVector3.create(0, 0, d.length!),
    {
      color: steel,
    },
  );
  builder.rod(
    "fore-end",
    hand,
    AutoMovieEngineVector3.create(0, 0, fore - 0.1),
    AutoMovieEngineVector3.create(0, 0, fore + 0.1),
    {
      color: "#55595f",
      density: 0.3,
    },
  );
  builder.rod(
    "grip",
    0.02,
    AutoMovieEngineVector3.create(0, -0.035, pull - 0.055),
    AutoMovieEngineVector3.create(0, -0.13, pull - 0.055),
    { color: steel },
  );
  builder.box(
    "trigger",
    AutoMovieEngineVector3.create(0.008, 0.02, 0.006),
    AutoMovieEngineVector3.create(0, -0.05, pull - 0.003),
    {
      color: "#55595f",
    },
  );

  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, -0.0825, pull - 0.055),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: 0.04,
    length: 0.095,
  });
  builder.affordance({
    id: "trigger",
    kind: "trigger",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, -0.05, pull),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    travel: LONG_GUN_TRIGGER,
    parts: ["trigger"],
  });
  builder.affordance({
    id: "foreEnd",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, fore),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "power",
    aperture: 2 * hand,
    length: 0.2,
    ...(kind === "shotgun" ? { rides: "pump" } : {}),
  });
  builder.affordance({
    id: "butt",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, -0.035, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: 0.04,
    depth: 0.11,
    ...(kind === "carbine" ? { rides: "stock" } : {}),
  });
  // A muzzle-loader's muzzle is a socket the cartridge and the rod go into; the others' a surface along the bore.
  builder.affordance({
    id: "muzzle",
    kind: kind === "musket" ? "socket" : "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, d.length!),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  // The sight line runs at the sight height over the bore, from the breech to above the muzzle.
  builder.affordance({
    id: "sight",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.sightHeight!, breech),
    ),
    extent: null,
  });
  builder.affordance({
    id: "frontSight",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.sightHeight!, d.length!),
    ),
    extent: null,
  });
  if (kind === "musket") musketLongGunLock(builder, d);
  else if (kind === "rifle") boltLongGunLock(builder, d);
  else if (kind === "leverAction") leverLongGunLock(builder, d);
  else if (kind === "carbine")
    builder.affordance({
      id: "stock",
      kind: "slider",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, -0.035, 0),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(0, 0, -1),
      ),
      extent: null,
      travel: d.travel!,
      parts: ["stock"],
    });
  else
    builder.affordance({
      id: "pump",
      kind: "slider",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, 0, fore),
        AutoMovieEngineVector3.create(0, -1, 0),
        AutoMovieEngineVector3.create(0, 0, -1),
      ),
      extent: null,
      travel: d.travel!,
      parts: ["fore-end"],
    });
  return { success: true, value: builder.build(d.mass!) };
}
