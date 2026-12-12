import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeIceSkate } from "../../sport/AutoMovieArchetypeIceSkate";
import { ICE_SKATE_FIT } from "./ICE_SKATE_FIT";
import { ICE_SKATE_GEOMETRY } from "./ICE_SKATE_GEOMETRY";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * One coarse hockey skate, resting on the runner with the toe toward +Z. Its
 * intended foot length and runner length are from the CCM 2016 size guide.
 */
export function createIceSkateArchetype(
  params: AutoMovieArchetypeIceSkate.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<AutoMovieArchetypeIceSkate.Affordance, "mass"> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<"mass"> =
  new AutoMovieArchetypeDrawSession("iceSkate", { mass: "kg" }, seed, params, errors);
  const { mass }: Record<"mass", number> = draw.dimensions({
    mass: AutoMovieArchetypeBand.of(
      "kg",
      0.7,
      1.1,
      AutoMovieArchetypeBand.TYPICAL_MASS,
      true,
    ),
  });
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
  AutoMovieArchetypeIceSkate.Affordance,
  "mass"
> = new AutoMovieArchetypeBuilder({
  material: "composite",
  acoustic: "metal",
  id: params.id,
  name: "hockey skate",
  draw,
});
  const sole: number = ICE_SKATE_GEOMETRY.steel + ICE_SKATE_GEOMETRY.holder;
  const heel: number = -ICE_SKATE_FIT.foot / 4;
  builder.box(
    "boot",
    AutoMovieEngineVector3.create(
      ICE_SKATE_GEOMETRY.width,
      ICE_SKATE_GEOMETRY.sole,
      ICE_SKATE_FIT.foot,
    ),
    AutoMovieEngineVector3.create(0, sole + ICE_SKATE_GEOMETRY.sole / 2, 0),
    { color: "#182432" },
  );
  builder.box(
    "ankle-shell",
    AutoMovieEngineVector3.create(
      ICE_SKATE_GEOMETRY.width,
      ICE_SKATE_GEOMETRY.collar,
      ICE_SKATE_FIT.foot / 2,
    ),
    AutoMovieEngineVector3.create(
      0,
      sole + ICE_SKATE_GEOMETRY.sole + ICE_SKATE_GEOMETRY.collar / 2,
      heel,
    ),
    { color: "#273645" },
  );
  builder.box(
    "runner",
    AutoMovieEngineVector3.create(
      ICE_SKATE_GEOMETRY.thickness,
      ICE_SKATE_GEOMETRY.steel,
      ICE_SKATE_FIT.blade,
    ),
    AutoMovieEngineVector3.create(0, ICE_SKATE_GEOMETRY.steel / 2, 0),
    { color: "#adb8c0" },
  );
  for (const [end, sign] of [
  ["front", 1],
  ["rear", -1],
] as const)
  builder.box(
    `holder-${end}`,
    AutoMovieEngineVector3.create(
      ICE_SKATE_GEOMETRY.width / 3,
      ICE_SKATE_GEOMETRY.holder,
      ICE_SKATE_FIT.blade / 5,
    ),
    AutoMovieEngineVector3.create(
      0,
      ICE_SKATE_GEOMETRY.steel + ICE_SKATE_GEOMETRY.holder / 2,
      (sign * ICE_SKATE_FIT.blade) / 3,
    ),
    { color: "#ecf0ee" },
  );
  const boot: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    sole + ICE_SKATE_GEOMETRY.sole,
    heel,
  );
  builder.affordance({
    id: "boot",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(boot),
    extent: null,
  });
  for (const [id, x] of [
  ["blade", 0],
  ["leftEdge", ICE_SKATE_GEOMETRY.thickness / 2],
  ["rightEdge", -ICE_SKATE_GEOMETRY.thickness / 2],
] as const)
  builder.affordance({
    id,
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(x, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(mass) };
}
