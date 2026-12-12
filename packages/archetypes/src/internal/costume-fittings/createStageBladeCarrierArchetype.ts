import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeStageBladeCarrier } from "../../weapons/AutoMovieArchetypeStageBladeCarrier";
import { buildStageCarrierConstruction } from "../stage-prop-geometry/buildStageCarrierConstruction";
import { facingWearerStageCarrierConstruction } from "../stage-prop-geometry/facingWearerStageCarrierConstruction";
import { HOLSTER_THROAT } from "./HOLSTER_THROAT";
import { HOLSTER_THROAT_LIP } from "./HOLSTER_THROAT_LIP";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { STAGE_BLADE_CARRIER_KINDS } from "../stage-prop-geometry/STAGE_BLADE_CARRIER_KINDS";

/** Worn blade carrier silhouette. */
export function createStageBladeCarrierArchetype(
  params: AutoMovieArchetypeStageBladeCarrier.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageBladeCarrier.Affordance,
  AutoMovieArchetypeStageBladeCarrier.Dimension
> {
  const kind: AutoMovieArchetypeStageBladeCarrier.Kind = params.kind;
  if (!STAGE_BLADE_CARRIER_KINDS.includes(kind))
    return refuseArchetypeVariant("stageBladeCarrier", "kind", kind, STAGE_BLADE_CARRIER_KINDS);
  return buildStageCarrierConstruction(kind, params, seed, (builder, d) => {
    const length: number = d.length!;
    const thick: number = d.thickness! + HOLSTER_THROAT_LIP;
    builder.box(
      "body",
      AutoMovieEngineVector3.create(
        d.thickness!,
        length - HOLSTER_THROAT,
        d.width!,
      ),
      AutoMovieEngineVector3.create(0, (length - HOLSTER_THROAT) / 2, 0),
      { color: "#4a3426" },
    );
    builder.box(
      "throat",
      AutoMovieEngineVector3.create(
        thick,
        HOLSTER_THROAT,
        d.width! + HOLSTER_THROAT_LIP,
      ),
      AutoMovieEngineVector3.create(0, length - HOLSTER_THROAT / 2, 0),
      { color: "#8a8d91" },
    );
    builder.affordance({
      id: "mouth",
      kind: "socket",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, length, 0),
      ),
      extent: null,
    });
    builder.affordance({
      id: "belt",
      kind: "hook",
      frame: facingWearerStageCarrierConstruction(
        AutoMovieEngineVector3.create(
          -thick / 2,
          length - HOLSTER_THROAT / 2,
          0,
        ),
      ),
      extent: null,
    });
  });
}
