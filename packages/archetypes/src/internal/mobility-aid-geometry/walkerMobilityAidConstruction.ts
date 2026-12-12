import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeMobilityAid } from "../../props/AutoMovieArchetypeMobilityAid";
import type { MobilityAidConstructionWalkerContact } from "./MobilityAidConstructionWalkerContact";
import { drawMobilityAidConstruction } from "./drawMobilityAidConstruction";
import { mobilityAidConstructionMetal } from "./mobilityAidConstructionMetal";
import { tipMobilityAidConstruction } from "./tipMobilityAidConstruction";

/**
 * Build a walking frame with paired side rail grips and a central floor tip.
 */
export function walkerMobilityAidConstruction(
  params: Omit<AutoMovieArchetypeMobilityAid.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  MobilityAidConstructionWalkerContact,
  AutoMovieArchetypeMobilityAid.Dimension
> {
  const admitted = drawMobilityAidConstruction<MobilityAidConstructionWalkerContact>(
    "walker",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const height: number = d.height!;
  const r: number = d.diameter! / 2;
  // Four legs, a rail along each side and a bar across the front, all at the handle height.
  const x: number = d.width! / 2 - r;
  const z: number = d.depth! / 2 - r;
  const top: number = height - r;
  for (const [id, sx, sz] of [
    ["legFrontLeft", 1, 1],
    ["legFrontRight", -1, 1],
    ["legBackLeft", 1, -1],
    ["legBackRight", -1, -1],
  ] as const)
    builder.rod(
      id,
      r,
      AutoMovieEngineVector3.create(sx * x, 0, sz * z),
      AutoMovieEngineVector3.create(sx * x, top, sz * z),
      {
        color: mobilityAidConstructionMetal,
      },
    );
  builder.rod(
    "front",
    r,
    AutoMovieEngineVector3.create(-x, top, z),
    AutoMovieEngineVector3.create(x, top, z),
    { color: mobilityAidConstructionMetal },
  );
  for (const [id, sx] of [
    ["leftGrip", 1],
    ["rightGrip", -1],
  ] as const) {
    builder.rod(
      id,
      r,
      AutoMovieEngineVector3.create(sx * x, top, -z),
      AutoMovieEngineVector3.create(sx * x, top, z),
      {
        color: "#2c2f33",
      },
    );
    builder.affordance({
      id,
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(sx * x, top, 0),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      grip: "power",
      aperture: 2 * r,
      length: 2 * z,
    });
  }

  tipMobilityAidConstruction(builder);
  return { success: true, value: builder.build(d.mass!) };
}
