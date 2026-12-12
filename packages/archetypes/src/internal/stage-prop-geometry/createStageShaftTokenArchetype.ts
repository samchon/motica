import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeProjectile } from "../../weapons/AutoMovieArchetypeProjectile";
import { AutoMovieArchetypeStageShaftToken } from "../../weapons/AutoMovieArchetypeStageShaftToken";
import { PROJECTILE_STEEL_OVER_ASH } from "./PROJECTILE_STEEL_OVER_ASH";
import { STAGE_SHAFT_TOKEN_PINCH } from "./STAGE_SHAFT_TOKEN_PINCH";
import { buildStageTokenConstruction } from "./buildStageTokenConstruction";
import { projectileFlight } from "./projectileFlight";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { STAGE_SHAFT_TOKEN_KINDS } from "./STAGE_SHAFT_TOKEN_KINDS";

/** Slender shaft stage token. */
export function createStageShaftTokenArchetype(
  params: Omit<AutoMovieArchetypeStageShaftToken.IParams, "model"> &
    Pick<AutoMovieArchetypeProjectile.IParams, "model">,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageShaftToken.Affordance,
  AutoMovieArchetypeStageShaftToken.Dimension
> {
  const kind: AutoMovieArchetypeStageShaftToken.Kind = params.kind;
  if (!STAGE_SHAFT_TOKEN_KINDS.includes(kind))
    return refuseArchetypeVariant("stageShaftToken", "kind", kind, STAGE_SHAFT_TOKEN_KINDS);
  return buildStageTokenConstruction(kind, params, seed, (builder, d, model) => {
    const length: number = d.length!;
    const head: number = kind === "bolt" ? d.head! : 0;
    const r: number = d.diameter! / 2;
    builder.rod(
      "shaft",
      r,
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, length - head, 0),
      {
        color: "#b98d5b",
        surface: "wood",
      },
    );
    if (kind === "bolt")
      builder.rod(
        "head",
        d.headWidth! / 2,
        AutoMovieEngineVector3.create(0, length - head, 0),
        AutoMovieEngineVector3.create(0, length, 0),
        {
          color: "#55595f",
          density: PROJECTILE_STEEL_OVER_ASH,
          surface: "steel",
        },
      );
    builder.affordance({
      id: "shaft",
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, (length - head) / 2, 0),
        AutoMovieEngineVector3.create(0, 0, -1),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      grip: "precision",
      aperture: 2 * r,
      length: length - head,
    });
    // Where the fingers pinch the shaft to set the nock on a string: just
    // ahead of the nock, a pinch's width along it.
    builder.affordance({
      id: "nockGrip",
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, STAGE_SHAFT_TOKEN_PINCH, 0),
        AutoMovieEngineVector3.create(0, 0, -1),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      grip: "precision",
      aperture: 2 * r,
      length: STAGE_SHAFT_TOKEN_PINCH,
    });
    builder.affordance({
      id: "nock",
      kind: "socket",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, 0, 0),
        AutoMovieEngineVector3.create(0, -1, 0),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
    });
    builder.affordance({
      id: "tip",
      kind: "surface",
      direction: "along",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, length, 0),
      ),
      extent: null,
    });
    return builder.build(d.mass!, {
      rests: "wood",
      ...projectileFlight(kind, model, r),
    });
  });
}
