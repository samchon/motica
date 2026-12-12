import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeWaterPoloGoal } from "../../sport/AutoMovieArchetypeWaterPoloGoal";
import { WATER_POLO_GOAL_BANDS } from "./WATER_POLO_GOAL_BANDS";
import { WATER_POLO_GOAL_FRAME } from "./WATER_POLO_GOAL_FRAME";
import { WATER_POLO_GOAL_UNITS } from "./WATER_POLO_GOAL_UNITS";
import type { WaterPoloGoalBuild } from "./WaterPoloGoalBuild";
import { buildWaterPoloGoalNet } from "./buildWaterPoloGoalNet";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** One floating water polo goal for deep water. */
export function createWaterPoloGoalArchetype(
  params: AutoMovieArchetypeWaterPoloGoal.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeWaterPoloGoal.Affordance,
  AutoMovieArchetypeWaterPoloGoal.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeWaterPoloGoal.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "waterPoloGoal",
      WATER_POLO_GOAL_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeWaterPoloGoal.Dimension, number> =
    draw.dimensions(WATER_POLO_GOAL_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: WaterPoloGoalBuild = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: "floating water polo goal",
    material: "composite",
    acoustic: "metal",
    draw,
  });
  const half: number = d.width / 2;
  const post: number = half + d.bar / 2;
  const top: number = d.height + d.bar / 2;
  for (const [side, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const) {
    builder.box(
      `post-${side}`,
      AutoMovieEngineVector3.create(d.bar, d.height, d.bar),
      AutoMovieEngineVector3.create(sign * post, d.height / 2, -d.bar / 2),
      { color: WATER_POLO_GOAL_FRAME },
    );
    builder.box(
      `float-${side}`,
      AutoMovieEngineVector3.create(0.14, 0.13, d.depth + d.bar),
      AutoMovieEngineVector3.create(sign * (post + 0.08), -0.03, -d.depth / 2),
      { color: WATER_POLO_GOAL_FRAME },
    );
    builder.rod(
      `top-stay-${side}`,
      0.017,
      AutoMovieEngineVector3.create(sign * post, top, -d.bar),
      AutoMovieEngineVector3.create(sign * post, 0.66, -d.depth),
      { color: WATER_POLO_GOAL_FRAME },
    );
    builder.rod(
      `rear-stay-${side}`,
      0.017,
      AutoMovieEngineVector3.create(sign * post, 0.03, -d.depth),
      AutoMovieEngineVector3.create(sign * post, 0.66, -d.depth),
      { color: WATER_POLO_GOAL_FRAME },
    );
  }
  builder.box(
    "crossbar",
    AutoMovieEngineVector3.create(d.width + 2 * d.bar, d.bar, d.bar),
    AutoMovieEngineVector3.create(0, top, -d.bar / 2),
    { color: WATER_POLO_GOAL_FRAME },
  );
  buildWaterPoloGoalNet(builder, d, half);
  builder.affordance({
    id: "mouth",
    kind: "aperture",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
    width: d.width,
    height: d.height,
  });
  return { success: true, value: builder.build(d.mass) };
}
