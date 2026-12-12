import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { isArchetypeError } from "../seeded-parameters/isArchetypeError";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { AutoMovieArchetypeStageFittedCarrier } from "../../props/AutoMovieArchetypeStageFittedCarrier";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import type { IStageFittedCarrierEnvelope } from "./IStageFittedCarrierEnvelope";
import { STAGE_FITTED_CARRIER_GAP } from "./STAGE_FITTED_CARRIER_GAP";
import { STAGE_FITTED_CARRIER_MASS } from "./STAGE_FITTED_CARRIER_MASS";
import { STAGE_FITTED_CARRIER_WALL } from "./STAGE_FITTED_CARRIER_WALL";
import { envelopeStageFittedCarrier } from "./envelopeStageFittedCarrier";
import { invalidEnvelopeStageFittedCarrier } from "./invalidEnvelopeStageFittedCarrier";

/** Fit a hollow digital carrier to a separate padded two-handed display model. */
export function createStageFittedCarrierArchetype(
  params: AutoMovieArchetypeStageFittedCarrier.IParams,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageFittedCarrier.Affordance,
  AutoMovieArchetypeStageFittedCarrier.Dimension
> {
  const {
    display,
    id = "stageFittedCarrier",
  }: AutoMovieArchetypeStageFittedCarrier.IParams = params;
  const errors: IAutoMovieArchetypeError[] = [];
  if (id === display?.id)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "stageFittedCarrier",
      axis: "id",
      value: id,
      feasible: null,
      reason: "the carrier and the padded display share a scene identity",
      fix: "give the carrier its own scene id",
    }));
  let envelope: IStageFittedCarrierEnvelope | undefined;
  if (display?.archetype !== "stageBladeProp" || display.name !== "padded longsword stage prop")
    errors.push(invalidEnvelopeStageFittedCarrier(display?.id));
  else
    try {
      envelope = envelopeStageFittedCarrier(display);
    } catch (error) {
      if (!(isArchetypeError(error))) throw error;
      errors.push(error);
    }
  if (envelope === undefined || errors.length > 0) return refusedArchetypeConstruction(errors);
  const { tip, guardTop, radius }: IStageFittedCarrierEnvelope = envelope;
  const inner: number = 2 * (radius + STAGE_FITTED_CARRIER_GAP);
  const outer: number = inner + 2 * STAGE_FITTED_CARRIER_WALL;
  const mouthY: number = STAGE_FITTED_CARRIER_WALL + tip - guardTop;
  const seatedY: number = mouthY + guardTop + STAGE_FITTED_CARRIER_GAP;
  const openingY: number = mouthY + tip + STAGE_FITTED_CARRIER_GAP;
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeStageFittedCarrier.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "stageFittedCarrier",
      { length: "m", opening: "m" },
      undefined,
    );
  draw.derive("length", mouthY);
  draw.derive("opening", inner);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeStageFittedCarrier.Affordance,
    AutoMovieArchetypeStageFittedCarrier.Dimension
  > = new AutoMovieArchetypeBuilder({
    id,
    name: "fitted padded display carrier",
    material: "foam",
    draw,
  });

  const height: number = mouthY - STAGE_FITTED_CARRIER_WALL;
  const center: number = STAGE_FITTED_CARRIER_WALL + height / 2;
  const offset: number = (inner + STAGE_FITTED_CARRIER_WALL) / 2;
  builder.box(
    "base",
    AutoMovieEngineVector3.create(outer, STAGE_FITTED_CARRIER_WALL, outer),
    AutoMovieEngineVector3.create(0, STAGE_FITTED_CARRIER_WALL / 2, 0),
    {
      color: "#49415c",
    },
  );
  for (const [side, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const)
    builder.box(
      side + "-wall",
      AutoMovieEngineVector3.create(STAGE_FITTED_CARRIER_WALL, height, outer),
      AutoMovieEngineVector3.create(sign * offset, center, 0),
      {
        color: "#756688",
      },
    );
  for (const [side, sign] of [
    ["front", 1],
    ["rear", -1],
  ] as const)
    builder.box(
      side + "-wall",
      AutoMovieEngineVector3.create(inner, height, STAGE_FITTED_CARRIER_WALL),
      AutoMovieEngineVector3.create(0, center, sign * offset),
      {
        color: "#8a789c",
      },
    );
  builder.affordance({
    id: "mouth",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, mouthY, 0),
    ),
    extent: null,
  });
  for (const [site, y] of [
    ["opening", openingY],
    ["seated", seatedY],
  ] as const)
    builder.affordance({
      id: site,
      kind: "socket",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, y, 0),
        AutoMovieEngineVector3.create(0, -1, 0),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
    });
  builder.affordance({
    id: "belt",
    kind: "hook",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(-outer / 2, mouthY - outer / 2, 0),
      AutoMovieEngineVector3.create(-1, 0, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(STAGE_FITTED_CARRIER_MASS) };
}
