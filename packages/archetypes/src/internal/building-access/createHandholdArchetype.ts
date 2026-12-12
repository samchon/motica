import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeHandhold } from "../../architecture/AutoMovieArchetypeHandhold";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { HANDHOLD_BANDS } from "./HANDHOLD_BANDS";
import { HANDHOLD_ESTIMATES as ESTIMATES } from "./HANDHOLD_ESTIMATES";
import { HANDHOLD_LOOP } from "./HANDHOLD_LOOP";
import { HANDHOLD_STRAPS } from "./HANDHOLD_STRAPS";
import { HANDHOLD_UNITS } from "./HANDHOLD_UNITS";
import type { IHandholdStrapModel } from "./IHandholdStrapModel";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A handhold a standing passenger holds in a bus or a train: an upright pole,
 * or a strap hanging from the overhead rail.
 */
export function createHandholdArchetype(
  params: AutoMovieArchetypeHandhold.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeHandhold.Affordance,
  AutoMovieArchetypeHandhold.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeHandhold.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeHandhold.Dimension>(
      "handhold",
      HANDHOLD_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeHandhold.Kind = params.kind;
  if (!Object.hasOwn(HANDHOLD_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, HANDHOLD_BANDS);
  const strap: IHandholdStrapModel = draw.model<AutoMovieArchetypeHandhold.Strap>(
    "strap",
    params.strap,
    HANDHOLD_STRAPS[kind],
  );
  const d: Partial<Record<AutoMovieArchetypeHandhold.Dimension, number>> = {
    ...draw.dimensions(
      HANDHOLD_BANDS[kind],
      HANDHOLD_BANDS,
    ),
    ...strap.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeHandhold.Affordance,
    AutoMovieArchetypeHandhold.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: kind === "pole" ? "steel" : "composite",
    acoustic: kind === "pole" ? "metal" : "plastic",
    id: params.id,
    name:
      strap.name === undefined ? "grab pole" : `hanging strap ${strap.name}`,
    draw,
  });
  const height: number = d.height!;
  const diameter: number = d.diameter!;
  if (kind === "pole") {
    builder.rod(
      "pole",
      diameter / 2,
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, height, 0),
      {
        color: "#d9c21a",
        surface: "steel",
      },
    );
    builder.affordance({
      id: "pole",
      kind: "bar",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, height / 2, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      grip: "power",
      aperture: diameter,
      length: height,
    });
  } else {
    const length: number = d.length!;
    const foot: number = height - length;
    builder.rod(
      "rail",
      diameter / 2,
      AutoMovieEngineVector3.create(-ESTIMATES.run / 2, height, 0),
      AutoMovieEngineVector3.create(ESTIMATES.run / 2, height, 0),
      { color: "#b9bec4", surface: "steel" },
    );
    builder.box(
      "strap",
      AutoMovieEngineVector3.create(
        ESTIMATES.tape,
        length - HANDHOLD_LOOP / 2,
        ESTIMATES.tape,
      ),
      AutoMovieEngineVector3.create(
        0,
        (height + foot + HANDHOLD_LOOP / 2) / 2,
        0,
      ),
      { color: "#1d1d1d" },
    );
    builder.affordance({
      id: "rail",
      kind: "bar",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, height, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      grip: "power",
      aperture: diameter,
      length: ESTIMATES.run,
    });
    builder.affordance({
      id: "strap",
      kind: "handle",
      symmetry: "none",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, foot, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      grip: "hook",
    });
  }
  return { success: true, value: builder.build(d.mass!) };
}
