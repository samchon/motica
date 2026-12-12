import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeStagePracticeSwordProp } from "../../props/AutoMovieArchetypeStagePracticeSwordProp";
import type { IStageBladeConstructionProfile } from "./IStageBladeConstructionProfile";
import { STAGE_PRACTICE_SWORD_PROP_EDGE } from "./STAGE_PRACTICE_SWORD_PROP_EDGE";
import { buildStageBladeConstruction } from "./buildStageBladeConstruction";
import { roundGuardStageBladeConstruction } from "./roundGuardStageBladeConstruction";

/** Padded practice sword silhouette. */
export function createStagePracticeSwordPropArchetype(
  params: AutoMovieArchetypeStagePracticeSwordProp.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStagePracticeSwordProp.Affordance,
  AutoMovieArchetypeStagePracticeSwordProp.Dimension
> {
  return buildStageBladeConstruction(
    "shinai",
    params,
    seed,
    true,
    (builder, profile) => {
      roundGuardStageBladeConstruction(builder, profile);
      const { length, shaftRadius }: IStageBladeConstructionProfile =
        profile;
      builder.rod(
        "binding",
        shaftRadius + 0.003,
        AutoMovieEngineVector3.create(0, 0.74 * length, 0),
        AutoMovieEngineVector3.create(0, 0.77 * length, 0),
        { color: "#fff0b2" },
      );
    },
    STAGE_PRACTICE_SWORD_PROP_EDGE,
  );
}
