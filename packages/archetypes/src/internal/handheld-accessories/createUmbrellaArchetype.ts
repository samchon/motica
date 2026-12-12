import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeUmbrella } from "../../props/AutoMovieArchetypeUmbrella";
import type { IUmbrellaModel } from "./IUmbrellaModel";
import { UMBRELLA_BANDS } from "./UMBRELLA_BANDS";
import { UMBRELLA_CANOPY } from "./UMBRELLA_CANOPY";
import { UMBRELLA_HANDLE } from "./UMBRELLA_HANDLE";
import { UMBRELLA_MODELS } from "./UMBRELLA_MODELS";
import { UMBRELLA_SHAFT } from "./UMBRELLA_SHAFT";
import { UMBRELLA_UNITS } from "./UMBRELLA_UNITS";
import { furlUmbrellaRunnerArchetype } from "./furlUmbrellaRunnerArchetype";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A stick umbrella, open over the head or closed and carried. */
export function createUmbrellaArchetype(
  params: AutoMovieArchetypeUmbrella.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeUmbrella.Affordance,
  AutoMovieArchetypeUmbrella.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeUmbrella.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeUmbrella.Dimension>(
      "umbrella",
      UMBRELLA_UNITS,
      seed,
      params,
      errors,
    );
  // The umbrella is one of BLUNT's two models whole.
  const model: IUmbrellaModel = draw.model(
    "model",
    params.model,
    UMBRELLA_MODELS,
  );
  const d: Record<AutoMovieArchetypeUmbrella.Dimension, number> = {
    ...draw.dimensions(UMBRELLA_BANDS),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeUmbrella.Affordance,
    AutoMovieArchetypeUmbrella.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: params.open === true ? "open umbrella" : "umbrella",
    draw,
  });
  builder.rod(
    "handle",
    d.gripDiameter / 2,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, UMBRELLA_HANDLE, 0),
    {
      color: "#3a2a1e",
    },
  );
  builder.rod(
    "shaft",
    UMBRELLA_SHAFT,
    AutoMovieEngineVector3.create(0, UMBRELLA_HANDLE, 0),
    AutoMovieEngineVector3.create(0, d.length, 0),
    {
      color: "#2c2f33",
    },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, UMBRELLA_HANDLE / 2, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: d.gripDiameter,
    length: UMBRELLA_HANDLE,
  });
  if (params.open !== true)
    furlUmbrellaRunnerArchetype(builder, d.length, d.canopy);
  if (params.open === true) {
    // The canopy under the shaft's top, the full open diameter across.
    const top: number = d.length;
    builder.rod(
      "canopy",
      d.canopy / 2,
      AutoMovieEngineVector3.create(0, top - UMBRELLA_CANOPY, 0),
      AutoMovieEngineVector3.create(0, top, 0),
      { color: "#1f2a44", density: 0.1 },
    );
    builder.affordance({
      id: "canopy",
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, top, 0),
      ),
      extent: null,
      width: d.canopy,
      depth: d.canopy,
    });
  }
  return { success: true, value: builder.build(d.mass) };
}
