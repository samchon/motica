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
import { AutoMovieArchetypeSnowboard } from "../../sport/AutoMovieArchetypeSnowboard";
import { SNOWBOARD_FORM } from "./SNOWBOARD_FORM";
import { SNOWBOARD_SIZE } from "./SNOWBOARD_SIZE";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A coarse snowboard with distinct binding sites and visible raised ends. */
export function createSnowboardArchetype(
  params: AutoMovieArchetypeSnowboard.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<AutoMovieArchetypeSnowboard.Affordance, "mass"> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<"mass"> =
    new AutoMovieArchetypeDrawSession(
      "snowboard",
      { mass: "kg" },
      seed,
      params,
      errors,
    );
  const { mass }: Record<"mass", number> = draw.dimensions({
    mass: AutoMovieArchetypeBand.of(
      "kg",
      2.8,
      3.8,
      AutoMovieArchetypeBand.TYPICAL_MASS,
      true,
    ),
  });
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeSnowboard.Affordance,
    "mass"
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "plastic",
    id: params.id,
    name: "snowboard",
    draw,
  });
  const profile: readonly (readonly [number, number, number])[] = [
    [-SNOWBOARD_SIZE.length / 2, SNOWBOARD_FORM.tip, SNOWBOARD_FORM.rise],
    [-SNOWBOARD_SIZE.length / 3, SNOWBOARD_FORM.hip, 0],
    [0, SNOWBOARD_SIZE.waist, 0],
    [SNOWBOARD_SIZE.length / 3, SNOWBOARD_FORM.hip, 0],
    [SNOWBOARD_SIZE.length / 2, SNOWBOARD_FORM.tip, SNOWBOARD_FORM.rise],
  ];
  const rings: readonly IAutoMovieVector3[][] = profile.map(
    ([z, width, rise]: readonly [
      number,
      number,
      number,
    ]): IAutoMovieVector3[] => [
      AutoMovieEngineVector3.create(-width / 2, rise, z),
      AutoMovieEngineVector3.create(width / 2, rise, z),
      AutoMovieEngineVector3.create(-width / 2, rise + SNOWBOARD_FORM.thickness, z),
      AutoMovieEngineVector3.create(width / 2, rise + SNOWBOARD_FORM.thickness, z),
    ],
  );
  for (let i: number = 1; i < rings.length; ++i)
    builder.convex(`deck-${i}`, [...rings[i - 1]!, ...rings[i]!], undefined, {
      color: "#35999e",
    });
  builder.affordance({
    id: "deck",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, SNOWBOARD_FORM.thickness, 0),
    ),
    extent: null,
    width: SNOWBOARD_SIZE.waist,
    depth: (2 * SNOWBOARD_SIZE.length) / 3,
  });
  const padHeight: number = 0.015;
  const padDepth: number = 0.12;
  for (const [id, sign] of [
    ["frontBinding", -1],
    ["rearBinding", 1],
  ] as const) {
    const z: number = (sign * SNOWBOARD_SIZE.stance) / 2;
    builder.box(
      id,
      AutoMovieEngineVector3.create(SNOWBOARD_SIZE.waist, padHeight, padDepth),
      AutoMovieEngineVector3.create(
        0,
        SNOWBOARD_FORM.thickness + padHeight / 2,
        z,
      ),
      { color: "#25384a" },
    );
    builder.affordance({
      id,
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(
          0,
          SNOWBOARD_FORM.thickness + padHeight,
          z,
        ),
      ),
      extent: null,
      width: SNOWBOARD_SIZE.waist,
      depth: padDepth,
    });
  }
  for (const [id, sign] of [
    ["leftEdge", 1],
    ["rightEdge", -1],
  ] as const)
    builder.affordance({
      id,
      kind: "socket",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create((sign * SNOWBOARD_SIZE.waist) / 2, 0, 0),
      ),
      extent: null,
    });
  return { success: true, value: builder.build(mass) };
}
