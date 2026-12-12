import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeTray } from "../../props/AutoMovieArchetypeTray";
import type { ITrayConstructionDrawModel } from "./ITrayConstructionDrawModel";
import type { ITrayConstructionDrawResult } from "./ITrayConstructionDrawResult";
import { TRAY_BANDS } from "./TRAY_BANDS";
import { TRAY_MODELS } from "./TRAY_MODELS";
import { TRAY_UNITS } from "./TRAY_UNITS";
import { TRAY_WALL } from "./TRAY_WALL";
import type { TrayConstructionBuilder } from "./TrayConstructionBuilder";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Resolve a recorded carrier and build its common floor and walls.
 */
export function drawTrayConstruction<Id extends AutoMovieArchetypeTray.Affordance>(
  kind: AutoMovieArchetypeTray.Kind,
  params: Omit<AutoMovieArchetypeTray.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IAdmission<ITrayConstructionDrawResult<Id>> {
  if (!Object.hasOwn(TRAY_BANDS, kind))
    return refuseArchetypeVariant("tray", "kind", kind, TRAY_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const session: AutoMovieArchetypeDrawSession<AutoMovieArchetypeTray.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeTray.Dimension>(
      "tray",
      TRAY_UNITS,
      seed,
      params,
      errors,
    );
  const drawn: Partial<Record<AutoMovieArchetypeTray.Dimension, number>> =
    session.dimensions(TRAY_BANDS[kind]);
  // A tray or a basket is one of IKEA's read models whole.
  const model: ITrayConstructionDrawModel = session.model<AutoMovieArchetypeTray.Model>(
    "model",
    params.model,
    TRAY_MODELS[kind],
  );
  const read: Partial<Record<AutoMovieArchetypeTray.Dimension, number>> = {
    ...drawn,
    ...model.figures,
  };
  const d: Record<AutoMovieArchetypeTray.Dimension, number> = {
    width: read.width!,
    depth: read.depth!,
    height: read.height!,
    mass: read.mass!,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: TrayConstructionBuilder<Id | "inside"> = new AutoMovieArchetypeBuilder(
    {
      material: "composite",
      acoustic: "plastic",
      id: params.id,
      name: kind,
      draw: session,
    },
  );
  const color: string = kind === "tray" ? "#6b4a2f" : "#b08d57";
  const hx: number = d.width / 2;
  const hz: number = d.depth / 2;
  const up: number = (d.height + TRAY_WALL) / 2;
  const tall: number = d.height - TRAY_WALL;
  builder.box(
    "floor",
    AutoMovieEngineVector3.create(d.width, TRAY_WALL, d.depth),
    AutoMovieEngineVector3.create(0, TRAY_WALL / 2, 0),
    { color },
  );
  for (const [id, size, at] of [
    [
      "wallFront",
      AutoMovieEngineVector3.create(d.width, tall, TRAY_WALL),
      AutoMovieEngineVector3.create(0, up, hz - TRAY_WALL / 2),
    ],
    [
      "wallBack",
      AutoMovieEngineVector3.create(d.width, tall, TRAY_WALL),
      AutoMovieEngineVector3.create(0, up, -hz + TRAY_WALL / 2),
    ],
    [
      "wallLeft",
      AutoMovieEngineVector3.create(
        TRAY_WALL,
        tall,
        d.depth - 2 * TRAY_WALL,
      ),
      AutoMovieEngineVector3.create(hx - TRAY_WALL / 2, up, 0),
    ],
    [
      "wallRight",
      AutoMovieEngineVector3.create(
        TRAY_WALL,
        tall,
        d.depth - 2 * TRAY_WALL,
      ),
      AutoMovieEngineVector3.create(-hx + TRAY_WALL / 2, up, 0),
    ],
  ] as const)
    builder.box(id, size, at, { color });
  builder.affordance({
    id: "inside",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, TRAY_WALL, 0),
    ),
    extent: null,
    width: d.width - 2 * TRAY_WALL,
    depth: d.depth - 2 * TRAY_WALL,
  });
  return { success: true, value: { builder, d } };
}
