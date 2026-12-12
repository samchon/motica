import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeVessel } from "../../props/AutoMovieArchetypeVessel";
import { ARCHETYPE_SHAPES_SIDES } from "../path-clearance/ARCHETYPE_SHAPES_SIDES";
import type { IVesselConstructionDrawModel } from "./IVesselConstructionDrawModel";
import type { IVesselConstructionDrawResult } from "./IVesselConstructionDrawResult";
import { VESSEL_BANDS } from "./VESSEL_BANDS";
import { VESSEL_COLORS } from "./VESSEL_COLORS";
import { VESSEL_MODELS } from "./VESSEL_MODELS";
import { VESSEL_UNITS } from "./VESSEL_UNITS";
import { VESSEL_WALL } from "./VESSEL_WALL";
import type { VesselConstructionBuilder } from "./VesselConstructionBuilder";
import type { VesselConstructionDrawContact } from "./VesselConstructionDrawContact";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Resolve recorded sizing, then lay out the shared open floor, walls and
 * surfaces.
 */
export function drawVesselConstruction<Id extends AutoMovieArchetypeVessel.Affordance>(
  kind: AutoMovieArchetypeVessel.Kind,
  params: Omit<AutoMovieArchetypeVessel.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IAdmission<IVesselConstructionDrawResult<Id>> {
  if (!Object.hasOwn(VESSEL_BANDS, kind))
    return refuseArchetypeVariant("vessel", "kind", kind, VESSEL_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const session: AutoMovieArchetypeDrawSession<AutoMovieArchetypeVessel.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeVessel.Dimension>(
      "vessel",
      VESSEL_UNITS,
      seed,
      params,
      errors,
    );
  const drawn: Partial<Record<AutoMovieArchetypeVessel.Dimension, number>> =
    session.dimensions(VESSEL_BANDS[kind]);
  // A bowl or an ashtray is one of the read models whole.
  const model: IVesselConstructionDrawModel = session.model<AutoMovieArchetypeVessel.Model>(
    "model",
    params.model,
    VESSEL_MODELS[kind],
  );
  const read: Partial<Record<AutoMovieArchetypeVessel.Dimension, number>> = {
    ...drawn,
    ...model.figures,
  };
  const d: Record<AutoMovieArchetypeVessel.Dimension, number> = {
    diameter: read.diameter!,
    height: read.height!,
    mass: read.mass!,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: VesselConstructionBuilder<Id | VesselConstructionDrawContact> = new AutoMovieArchetypeBuilder({
    material:
      kind === "bowl"
        ? "ceramic"
        : kind === "ashtray" || kind === "vase"
          ? "glass"
          : "steel",
    id: params.id,
    name: kind,
    draw: session,
  });
  const r: number = d.diameter / 2;
  const color: string = VESSEL_COLORS[kind];
  builder.rod(
    "floor",
    r,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, VESSEL_WALL, 0),
    { color },
  );
  for (const [id, size, at] of [
    [
      "wallFront",
      AutoMovieEngineVector3.create(
        d.diameter,
        d.height - VESSEL_WALL,
        VESSEL_WALL,
      ),
      AutoMovieEngineVector3.create(
        0,
        (d.height + VESSEL_WALL) / 2,
        r - VESSEL_WALL / 2,
      ),
    ],
    [
      "wallBack",
      AutoMovieEngineVector3.create(
        d.diameter,
        d.height - VESSEL_WALL,
        VESSEL_WALL,
      ),
      AutoMovieEngineVector3.create(
        0,
        (d.height + VESSEL_WALL) / 2,
        -r + VESSEL_WALL / 2,
      ),
    ],
    [
      "wallLeft",
      AutoMovieEngineVector3.create(
        VESSEL_WALL,
        d.height - VESSEL_WALL,
        d.diameter - 2 * VESSEL_WALL,
      ),
      AutoMovieEngineVector3.create(
        r - VESSEL_WALL / 2,
        (d.height + VESSEL_WALL) / 2,
        0,
      ),
    ],
    [
      "wallRight",
      AutoMovieEngineVector3.create(
        VESSEL_WALL,
        d.height - VESSEL_WALL,
        d.diameter - 2 * VESSEL_WALL,
      ),
      AutoMovieEngineVector3.create(
        -r + VESSEL_WALL / 2,
        (d.height + VESSEL_WALL) / 2,
        0,
      ),
    ],
  ] as const)
    builder.box(id, size, at, { color });
  builder.affordance({
    id: "rim",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.height, 0),
    ),
    extent: null,
    width: d.diameter,
    depth: d.diameter,
  });
  // Keep the rectangular site inside both the walls and the round floor hull.
  const supportedSpan: number = Math.min(
    d.diameter - 2 * VESSEL_WALL,
    d.diameter * Math.cos(Math.PI / ARCHETYPE_SHAPES_SIDES) * Math.SQRT1_2,
  );
  builder.affordance({
    id: "inside",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, VESSEL_WALL, 0),
    ),
    extent: null,
    materialPart: "floor",
    width: supportedSpan,
    depth: supportedSpan,
  });
  return { success: true, value: { builder, d } };
}
