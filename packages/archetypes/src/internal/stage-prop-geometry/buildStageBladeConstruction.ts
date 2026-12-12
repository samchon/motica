import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeStageBladeProp } from "../../props/AutoMovieArchetypeStageBladeProp";
import { STAGE_BLADE_LENGTH } from "./STAGE_BLADE_LENGTH";
import { STAGE_BLADE_PROFILES } from "./STAGE_BLADE_PROFILES";
import { STAGE_BLADE_UNITS } from "./STAGE_BLADE_UNITS";
import type { StageBladeConstructionDecorate } from "./StageBladeConstructionDecorate";
import type { StageBladeConstructionSpan } from "./StageBladeConstructionSpan";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Build a padded hand-held silhouette.
 *
 * The common digital profile has a grip, capped shaft and optional
 * form-specific guard detail.
 *
 * @param kind The selected stored profile label.
 * @param twoHand Whether the contact admits an authored two-hand pose.
 * @param decorate Places any guard and profile-dependent details.
 * @param edge The striking part as shares of the length from the handle's end,
 *   for a silhouette that cuts; none for a point weapon.
 * @param params The scene identifier and display length in metres.
 * @param seed Uses the original named draw session to resolve omitted settings.
 * @returns The admitted digital model or authored input findings.
 */
export function buildStageBladeConstruction(
  kind: AutoMovieArchetypeStageBladeProp.Kind,
  params: Omit<AutoMovieArchetypeStageBladeProp.IParams, "kind">,
  seed: number | undefined,
  twoHand: boolean,
  decorate: StageBladeConstructionDecorate,
  edge?: StageBladeConstructionSpan,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageBladeProp.Affordance,
  AutoMovieArchetypeStageBladeProp.Dimension
> {
  if (!Object.hasOwn(STAGE_BLADE_PROFILES, kind))
    return refuseArchetypeVariant("stageBladeProp", "kind", kind, STAGE_BLADE_PROFILES);
  const errors: IAutoMovieArchetypeError[] = [];
  const profile: (typeof STAGE_BLADE_PROFILES)[AutoMovieArchetypeStageBladeProp.Kind] =
    STAGE_BLADE_PROFILES[kind];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeStageBladeProp.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "stageBladeProp",
      STAGE_BLADE_UNITS,
      seed,
      {
        length: params.length,
      },
      errors,
    );
  const length: number =
    params.length === undefined
      ? draw.derive("length", profile.length)
      : draw.dimensions({ length: STAGE_BLADE_LENGTH }).length;
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeStageBladeProp.Affordance,
    AutoMovieArchetypeStageBladeProp.Dimension
  > = new AutoMovieArchetypeBuilder({
    draw,
    id: params.id,
    name: `padded ${kind} stage prop`,
    material: "foam",
  });
  const gripLength: number = profile.grip * length;
  const gripRadius: number = Math.min(0.016, 0.021 * length);
  const shaftRadius: number = profile.shaft * length;
  const guardRadius: number = profile.guard * length;
  const capRadius: number = Math.max(shaftRadius, 0.019 * length);
  const capY: number = length - capRadius;
  const guardDepth: number = 0.024 * length;

  builder.rod(
    "grip",
    gripRadius,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, gripLength, 0),
    {
      color: "#45465e",
    },
  );
  builder.rod(
    "shaft",
    shaftRadius,
    AutoMovieEngineVector3.create(0, gripLength, 0),
    AutoMovieEngineVector3.create(0, capY, 0),
    {
      color: profile.color,
    },
  );
  builder.ball("endCap", capRadius, AutoMovieEngineVector3.create(0, capY, 0), {
    color: "#fff0b2",
  });

  decorate(builder, {
    length,
    gripLength,
    guardRadius,
    guardDepth,
    shaftRadius,
  });

  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, gripLength / 2, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: twoHand ? "two-hand" : "power",
    aperture: 2 * gripRadius,
    length: gripLength,
  });

  // The contact regions a touch or a strike is read from: the point at the
  // end cap's tip, and for a cutting silhouette the edge on the grip's front
  // (+Z) side, centred on the striking part, its +X along the shaft.
  builder.affordance({
    id: "point",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, length, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  if (edge !== undefined) {
    const from: number = edge[0] * length;
    const to: number = edge[1] * length;
    builder.affordance({
      id: "edge",
      kind: "ledge",
      direction: "normal",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, (from + to) / 2, shaftRadius),
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      length: to - from,
    });
  }
  return { success: true, value: builder.build(0.2) };
}
