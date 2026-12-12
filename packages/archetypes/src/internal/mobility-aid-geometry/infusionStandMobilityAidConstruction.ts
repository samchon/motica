import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeMobilityAid } from "../../props/AutoMovieArchetypeMobilityAid";
import { INFUSION_STAND } from "./INFUSION_STAND";
import type { MobilityAidConstructionInfusionStandContact } from "./MobilityAidConstructionInfusionStandContact";
import { drawMobilityAidConstruction } from "./drawMobilityAidConstruction";
import { mobilityAidConstructionMetal } from "./mobilityAidConstructionMetal";
import { tipMobilityAidConstruction } from "./tipMobilityAidConstruction";

/**
 * Build a wheeled stand with a shaft grip, floor tip and bag hook.
 */
export function infusionStandMobilityAidConstruction(
  params: Omit<AutoMovieArchetypeMobilityAid.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  MobilityAidConstructionInfusionStandContact,
  AutoMovieArchetypeMobilityAid.Dimension
> {
  const admitted = drawMobilityAidConstruction<MobilityAidConstructionInfusionStandContact>(
    "infusionStand",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const height: number = d.height!;
  const r: number = d.diameter! / 2;
  const reach: number = d.width! / 2 - INFUSION_STAND.castor / 2;
  const leg: number = INFUSION_STAND.leg / 2;
  const hub: number = INFUSION_STAND.castor + leg;
  const outer: number = hub + INFUSION_STAND.outer;
  const legVolume: number = Math.PI * leg ** 2 * reach;
  const castorVolume: number =
    (4 / 3) * Math.PI * (INFUSION_STAND.castor / 2) ** 3;
  const outerVolume: number =
    Math.PI * r ** 2 * INFUSION_STAND.outer;
  const innerVolume: number =
    Math.PI * (INFUSION_STAND.inner / 2) ** 2 * (height - outer);
  const base: number = INFUSION_STAND.base / d.mass!;
  const perBase: number =
    base / (INFUSION_STAND.legs * (legVolume + castorVolume));
  const perTube: number = (1 - base) / (outerVolume + innerVolume);
  for (let k: number = 0; k < INFUSION_STAND.legs; ++k) {
    const angle: number = (2 * Math.PI * k) / INFUSION_STAND.legs;
    const out: ReturnType<typeof AutoMovieEngineVector3.create> =
      AutoMovieEngineVector3.create(Math.sin(angle), 0, Math.cos(angle));
    builder.rod(
      `leg${k}`,
      leg,
      AutoMovieEngineVector3.create(0, hub, 0),
      AutoMovieEngineVector3.create(out.x * reach, hub, out.z * reach),
      { color: mobilityAidConstructionMetal, share: perBase * legVolume },
    );
    builder.ball(
      `castor${k}`,
      INFUSION_STAND.castor / 2,
      AutoMovieEngineVector3.create(
        out.x * reach,
        INFUSION_STAND.castor / 2,
        out.z * reach,
      ),
      { color: "#2c2f33", share: perBase * castorVolume },
    );
  }
  builder.rod(
    "outerTube",
    r,
    AutoMovieEngineVector3.create(0, hub, 0),
    AutoMovieEngineVector3.create(0, outer, 0),
    {
      color: mobilityAidConstructionMetal,
      share: perTube * outerVolume,
    },
  );
  builder.rod(
    "innerTube",
    INFUSION_STAND.inner / 2,
    AutoMovieEngineVector3.create(0, outer, 0),
    AutoMovieEngineVector3.create(0, height, 0),
    {
      color: mobilityAidConstructionMetal,
      share: perTube * innerVolume,
    },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, (hub + outer) / 2, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: 2 * r,
    length: INFUSION_STAND.outer,
  });
  builder.affordance({
    id: "hook",
    kind: "hook",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, 0),
    ),
    extent: null,
  });

  tipMobilityAidConstruction(builder);
  return { success: true, value: builder.build(d.mass!) };
}
