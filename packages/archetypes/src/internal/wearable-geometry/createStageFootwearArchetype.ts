import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeStageFootwear } from "../../props/AutoMovieArchetypeStageFootwear";
import { STAGE_FOOTWEAR_BANDS } from "./STAGE_FOOTWEAR_BANDS";
import { STAGE_FOOTWEAR_HEEL_SEAT } from "./STAGE_FOOTWEAR_HEEL_SEAT";
import { STAGE_FOOTWEAR_PROFILES } from "./STAGE_FOOTWEAR_PROFILES";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Draw the shoe or sock with its model-local cavity and matching heel contacts. */
export function createStageFootwearArchetype(
  params: AutoMovieArchetypeStageFootwear.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageFootwear.Affordance,
  AutoMovieArchetypeStageFootwear.Dimension
> {
  const kind: AutoMovieArchetypeStageFootwear.Kind = params.kind;
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeStageFootwear.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "stageFootwear",
      { length: "m", width: "m", height: "m" },
      seed,
      params,
      errors,
    );
  const {
    length,
    width,
    height,
  }: Record<AutoMovieArchetypeStageFootwear.Dimension, number> =
    draw.dimensions(STAGE_FOOTWEAR_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const profile: (typeof STAGE_FOOTWEAR_PROFILES)[AutoMovieArchetypeStageFootwear.Kind] =
    STAGE_FOOTWEAR_PROFILES[kind];
  const wall: number = profile.thickness;
  const half: number = length / 2;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeStageFootwear.Affordance,
    AutoMovieArchetypeStageFootwear.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: kind === "shoe" ? "stage slip-on shoe" : "stage ankle sock",
    material: "composite",
    acoustic: "soft",
    draw,
  });
  const outerWidth: number = width + 2 * wall;
  const outerLength: number = length + 2 * wall;
  const color: AutoMovieArchetypeBuilder.IOptions = { color: profile.tint };
  const center: number = wall + height / 2;
  builder.box(
    "sole",
    AutoMovieEngineVector3.create(outerWidth, wall, outerLength),
    AutoMovieEngineVector3.create(0, wall / 2, 0),
    color,
  );
  for (const [side, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const)
    builder.box(
      side + "-upper",
      AutoMovieEngineVector3.create(wall, height, outerLength),
      AutoMovieEngineVector3.create((sign * (width + wall)) / 2, center, 0),
      color,
    );
  for (const [side, sign] of [
    ["toe", 1],
    ["heel", -1],
  ] as const)
    builder.box(
      side,
      AutoMovieEngineVector3.create(width, height, wall),
      AutoMovieEngineVector3.create(0, center, sign * (half + wall / 2)),
      color,
    );
  const pullY: number = wall + height + 0.07;
  const pullZ: number = -half - wall - 0.017;
  for (const [name, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const)
    builder.rod(
      name + "-pull-stay",
      0.006,
      AutoMovieEngineVector3.create(sign * 0.03, center, -half - wall / 2),
      AutoMovieEngineVector3.create(sign * 0.03, pullY, pullZ),
      color,
    );
  builder.rod(
    "pull",
    0.013,
    AutoMovieEngineVector3.create(-0.03, pullY, pullZ),
    AutoMovieEngineVector3.create(0.03, pullY, pullZ),
    {
      color: "#eaaf54",
    },
  );
  builder.affordance({
    id: "hold",
    kind: "handle",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, pullY, pullZ),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "power",
    symmetry: "round",
    aperture: 0.026,
    length: 0.06,
  });
  // The heel counter's sides, where a hand beside the heel pinches the wall
  // at its rim above the heel seat to pull the footwear on or off: the palm
  // on the wall's outer face, the fingers toward the heel.
  for (const [id, sign] of [
    ["heelLeft", 1],
    ["heelRight", -1],
  ] as const)
    builder.affordance({
      id,
      kind: "handle",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(
          (sign * (width + wall)) / 2,
          wall + height,
          -half + STAGE_FOOTWEAR_HEEL_SEAT,
        ),
        AutoMovieEngineVector3.create(sign, 0, 0),
        AutoMovieEngineVector3.create(0, -1, 0),
      ),
      extent: null,
      grip: "precision",
      aperture: wall,
    });
  builder.affordance({
    id: "opening",
    kind: "aperture",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, wall + height, half),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    width,
    height: length,
    extent: null,
  });
  builder.affordance({
    id: "wear",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, wall, -half + STAGE_FOOTWEAR_HEEL_SEAT),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(profile.mass) };
}
