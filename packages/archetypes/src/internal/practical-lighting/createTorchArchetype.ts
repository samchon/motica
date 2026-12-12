import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeTorch } from "../../props/AutoMovieArchetypeTorch";
import type { ITorchModel } from "./ITorchModel";
import { TORCH_HEAD } from "./TORCH_HEAD";
import { TORCH_HEAD_DIAMETER } from "./TORCH_HEAD_DIAMETER";
import { TORCH_MODELS } from "./TORCH_MODELS";
import { TORCH_PRESS } from "./TORCH_PRESS";
import { TORCH_UNITS } from "./TORCH_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build a Maglite-style flashlight standing on its tail along `+Y`. */
export function createTorchArchetype(
  params: AutoMovieArchetypeTorch.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeTorch.Affordance,
  AutoMovieArchetypeTorch.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeTorch.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeTorch.Dimension>(
      "torch",
      TORCH_UNITS,
      seed,
      params,
      errors,
    );
  // A torch is one of the maker's models whole.
  const model: ITorchModel = draw.model<AutoMovieArchetypeTorch.Model>(
    "model",
    params.model,
    TORCH_MODELS,
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const d: Record<AutoMovieArchetypeTorch.Dimension, number> = {
    length: model.figures.length!,
    diameter: model.figures.diameter!,
    mass: model.figures.mass!,
  };
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeTorch.Affordance,
    AutoMovieArchetypeTorch.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "aluminium",
    id: params.id,
    name: "torch",
    draw,
  });
  const barrel: number = d.length - TORCH_HEAD;
  const r: number = d.diameter / 2;
  builder.rod(
    "barrel",
    r,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, barrel, 0),
    { color: "#2c2f33" },
  );
  builder.rod(
    "head",
    TORCH_HEAD_DIAMETER / 2,
    AutoMovieEngineVector3.create(0, barrel, 0),
    AutoMovieEngineVector3.create(0, d.length, 0),
    {
      color: "#3a3d42",
    },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, barrel / 2, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: d.diameter,
    length: barrel,
  });
  builder.affordance({
    id: "lens",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.length, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "switch",
    kind: "button",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, barrel - 0.02, r),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    travel: TORCH_PRESS,
  });
  return { success: true, value: builder.build(d.mass) };
}
