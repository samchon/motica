import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeHandgun } from "../../weapons/AutoMovieArchetypeHandgun";
import { HANDGUN_BANDS } from "../firearm-geometry/HANDGUN_BANDS";
import { HANDGUN_MODELS } from "../firearm-geometry/HANDGUN_MODELS";
import { HANDGUN_ACTIONS_ESTIMATES } from "./HANDGUN_ACTIONS_ESTIMATES";
import { HANDGUN_AMMUNITION } from "./HANDGUN_AMMUNITION";
import { HANDGUN_NAMES } from "./HANDGUN_NAMES";
import { HANDGUN_RACK } from "./HANDGUN_RACK";
import { HANDGUN_SIGHTS } from "./HANDGUN_SIGHTS";
import { HANDGUN_UNITS } from "./HANDGUN_UNITS";
import { flintlockHandgunActions } from "./flintlockHandgunActions";
import { gripHandgunActions } from "./gripHandgunActions";
import { radiusHandgunActions } from "./radiusHandgunActions";
import { revolverHandgunActions } from "./revolverHandgunActions";
import { triggerHandgunActions } from "./triggerHandgunActions";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A handgun as a film prop: a self-loading pistol, a slide over a frame with a
 * grip, a trigger and sights; a revolver, its hammer cocking and its cylinder
 * turning; or a flintlock pistol with the musket's lock.
 */
export function createHandgunArchetype(
  params: AutoMovieArchetypeHandgun.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeHandgun.Affordance,
  AutoMovieArchetypeHandgun.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeHandgun.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeHandgun.Dimension>(
      "handgun",
      HANDGUN_UNITS,
      seed,
      params,
      errors,
    );
  const frame: AutoMovieArchetypeHandgun.Frame = params.frame;
  // One of the frame's two read pistols whole, and a GLOCK's sights, which set its sight radius.
  if (!Object.hasOwn(HANDGUN_BANDS, frame))
    return refuseArchetypeVariant(draw.archetype, "frame", frame, HANDGUN_BANDS);
  const model: AutoMovieArchetypeDrawSession.IModel<
    AutoMovieArchetypeHandgun.Model,
    AutoMovieArchetypeHandgun.Dimension
  > =
    draw.model<AutoMovieArchetypeHandgun.Model>(
      "model",
      params.model,
      HANDGUN_MODELS[frame],
    );
  draw.model<AutoMovieArchetypeHandgun.Sights>(
    "sights",
    params.sights,
    model.name === undefined ? undefined : HANDGUN_SIGHTS[model.name],
  );
  draw.dimensions(HANDGUN_BANDS[frame], HANDGUN_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  // A revolver's or a flintlock pistol's sight line, where no maker gives its radius: a revolver's from the top strap's groove to the muzzle, a flintlock's along its barrel, which carries no sights.
  if (frame === "revolver" && draw.values.sightRadius === undefined)
    draw.derive("sightRadius", radiusHandgunActions(draw.values));
  if (frame === "flintlock") draw.derive("sightRadius", draw.values.barrel!);
  const d: Partial<Record<AutoMovieArchetypeHandgun.Dimension, number>> = {
    ...draw.values,
  };
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeHandgun.Affordance,
    AutoMovieArchetypeHandgun.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: HANDGUN_NAMES[frame],
    draw,
  });
  const loaded: number =
    params.loaded === true ? HANDGUN_AMMUNITION[frame] : 0;
  if (frame === "revolver" || frame === "flintlock") {
    if (frame === "revolver") revolverHandgunActions(builder, d);
    else flintlockHandgunActions(builder, d);
    return { success: true, value: builder.build(d.mass! + loaded) };
  }
  const slide: number = 0.028;
  const top: number = d.height!;
  const under: number = top - slide;
  const rear: number = -0.02;
  const muzzle: number = rear + d.length!;
  const steel: string = "#2c2f33";
  builder.box(
    "grip",
    AutoMovieEngineVector3.create(
      HANDGUN_ACTIONS_ESTIMATES.grip,
      under,
      d.gripDepth!,
    ),
    AutoMovieEngineVector3.create(0, under / 2, d.gripDepth! / 2),
    { color: steel, density: HANDGUN_ACTIONS_ESTIMATES.density },
  );
  builder.box(
    "slide",
    AutoMovieEngineVector3.create(d.width!, slide, d.length!),
    AutoMovieEngineVector3.create(0, top - slide / 2, (rear + muzzle) / 2),
    { color: steel },
  );
  triggerHandgunActions(builder, d, under);
  gripHandgunActions(builder, d, under);
  builder.affordance({
    id: "slide",
    kind: "slider",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, top - slide / 2, 0.01),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
    ),
    extent: null,
    grip: "power",
    aperture: d.width!,
    travel: HANDGUN_RACK,
    parts: ["slide"],
  });
  for (const [id, z] of [
    ["sight", rear + 0.01],
    ["frontSight", rear + 0.01 + d.sightRadius!],
  ] as const)
    builder.affordance({
      id,
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, top, z),
      ),
      extent: null,
      rides: "slide",
    });
  builder.affordance({
    id: "muzzle",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, top - slide / 2, muzzle),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "magazine",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, d.gripDepth! / 2),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass! + loaded) };
}
