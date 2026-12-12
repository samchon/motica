import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeGate } from "../../architecture/AutoMovieArchetypeGate";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { GATE_BANDS } from "./GATE_BANDS";
import { GATE_ESTIMATES as ESTIMATES } from "./GATE_ESTIMATES";
import { GATE_PASSAGES } from "./GATE_PASSAGES";
import { GATE_UNITS } from "./GATE_UNITS";
import { GATE_WING_FOOT as WING_FOOT } from "./GATE_WING_FOOT";
import type { IGateModel } from "./IGateModel";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Build a turnstile with one cabinet and an arm, or a speed gate with opposed
 * cabinets and two wings.
 */
export function createGateArchetype(
  params: AutoMovieArchetypeGate.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeGate.Affordance,
  AutoMovieArchetypeGate.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeGate.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeGate.Dimension>(
      "gate",
      GATE_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeGate.Kind = params.kind;
  if (!Object.hasOwn(GATE_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, GATE_BANDS);
  const model: IGateModel = draw.model<AutoMovieArchetypeGate.Passage>(
    "lane",
    params.lane,
    GATE_PASSAGES[kind],
  );
  const d: Partial<Record<AutoMovieArchetypeGate.Dimension, number>> = {
    ...draw.dimensions(
      GATE_BANDS[kind],
      GATE_BANDS,
    ),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeGate.Affordance,
    AutoMovieArchetypeGate.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: `${kind === "turnstile" ? "turnstile" : "speed gate"} ${model.name} mm`,
    draw,
  });
  const lane: number = d.passage!;
  const width: number = d.width!;
  const height: number = d.height!;
  const length: number = d.length!;
  const x: number = lane / 2 + width / 2;
  const steel: string = "#b9bec4";
  const sides: readonly (readonly [string, number])[] =
    kind === "turnstile"
      ? [["cabinet-right", -1]]
      : [
          ["cabinet-left", 1],
          ["cabinet-right", -1],
        ];
  for (const [id, sign] of sides)
    builder.box(
      id,
      AutoMovieEngineVector3.create(width, height, length),
      AutoMovieEngineVector3.create(sign * x, height / 2, 0),
      {
        color: steel,
      },
    );
  const barrier: number = d.barrier!;
  if (kind === "turnstile")
    builder.rod(
      "arm",
      d.arm! / 2,
      AutoMovieEngineVector3.create(-lane / 2, barrier, 0),
      AutoMovieEngineVector3.create(-lane / 2 + d.reach!, barrier, 0),
      { color: "#55595f" },
    );
  else
    for (const [id, sign] of [
      ["wing-left", 1],
      ["wing-right", -1],
    ] as const)
      builder.box(
        id,
        AutoMovieEngineVector3.create(
          lane / 2,
          barrier - WING_FOOT,
          ESTIMATES.wing,
        ),
        AutoMovieEngineVector3.create(
          (sign * lane) / 4,
          (barrier + WING_FOOT) / 2,
          0,
        ),
        { color: "#d6e6ef" },
      );
  builder.affordance({
    id: "passage",
    kind: "aperture",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
    width: lane,
    height,
  });
  builder.affordance({
    id: "top",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(-x, height, 0),
    ),
    extent: null,
    width,
    depth: length,
  });
  return { success: true, value: builder.build(d.mass!) };
}
