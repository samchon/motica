import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypePolearm } from "../../weapons/AutoMovieArchetypePolearm";
import type { IPolearmModel } from "./IPolearmModel";
import { POLEARM_BANDS } from "./POLEARM_BANDS";
import { POLEARM_HEAD_THICKNESS } from "./POLEARM_HEAD_THICKNESS";
import { POLEARM_LANCE_LENGTH } from "./POLEARM_LANCE_LENGTH";
import { POLEARM_MODELS } from "./POLEARM_MODELS";
import { POLEARM_UNITS } from "./POLEARM_UNITS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A weapon on a long shaft: a staff or a spear held in two hands, or a cavalry
 * lance couched in one.
 */
export function createPolearmArchetype(
  params: AutoMovieArchetypePolearm.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypePolearm.Affordance,
  AutoMovieArchetypePolearm.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypePolearm.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypePolearm.Dimension>(
      "polearm",
      POLEARM_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypePolearm.Kind = params.kind;
  // A spear's head is one catalogued spearhead whole; a lance's shaft is the read lance's overall length less its head.
  if (!Object.hasOwn(POLEARM_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, POLEARM_BANDS);
  const model: IPolearmModel = draw.model<AutoMovieArchetypePolearm.Model>(
    "model",
    params.model,
    POLEARM_MODELS[kind],
  );
  const drawn: Partial<Record<AutoMovieArchetypePolearm.Dimension, number>> =
    {
      ...draw.dimensions(
        POLEARM_BANDS[kind],
        POLEARM_BANDS,
      ),
      ...model.figures,
    };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const d: Partial<Record<AutoMovieArchetypePolearm.Dimension, number>> =
    kind === "lance"
      ? {
          ...drawn,
          length: POLEARM_LANCE_LENGTH - drawn.headLength!,
        }
      : drawn;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypePolearm.Affordance,
    AutoMovieArchetypePolearm.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: kind === "staff" ? "wood" : "composite",
    acoustic: kind === "staff" ? "wood" : "metal",
    id: params.id,
    name: kind,
    draw,
  });
  const length: number = d.length!;
  const head: number = d.headLength ?? 0;
  // The head carries its read mass as its share of the whole; the shaft carries the rest.
  const share: number = kind === "staff" ? 0 : d.headMass! / d.mass!;
  builder.rod(
    "shaft",
    d.diameter! / 2,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, length, 0),
    {
      color: "#b98d5b",
      ...(kind === "staff" ? {} : { share: 1 - share }),
    },
  );
  builder.affordance({
    id: "shaft",
    kind: "bar",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, length / 2, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "two-hand",
    aperture: d.diameter!,
    length,
  });
  if (kind === "lance")
    builder.affordance({
      id: "grip",
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, length / 2, 0),
        AutoMovieEngineVector3.create(0, 0, -1),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      grip: "power",
      aperture: d.diameter!,
    });
  if (kind !== "staff")
    builder.box(
      "head",
      AutoMovieEngineVector3.create(
        d.headWidth! * POLEARM_HEAD_THICKNESS,
        head,
        d.headWidth!,
      ),
      AutoMovieEngineVector3.create(0, length + head / 2, 0),
      { color: "#c9ccd1", share },
    );
  builder.affordance({
    id: "tip",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, length + head, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "butt",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass!) };
}
