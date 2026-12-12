import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeMobilityAid } from "../../props/AutoMovieArchetypeMobilityAid";
import { caneMobilityAidConstruction } from "./caneMobilityAidConstruction";
import { infusionStandMobilityAidConstruction } from "./infusionStandMobilityAidConstruction";
import { walkerMobilityAidConstruction } from "./walkerMobilityAidConstruction";
import { MOBILITY_AID_BANDS } from "./MOBILITY_AID_BANDS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * Replay a saved mobilityAid variant with the original dimensions, identifier
 * and model choices.
 */
export function createMobilityAidArchetype(
  params: AutoMovieArchetypeMobilityAid.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeMobilityAid.Affordance,
  AutoMovieArchetypeMobilityAid.Dimension
> {
  // Saved inputs are a wider record. The selected construction checks them with its own draw.
  if (!Object.hasOwn(MOBILITY_AID_BANDS, params.kind))
    return refuseArchetypeVariant("mobilityAid", "kind", params.kind, MOBILITY_AID_BANDS);
  if (params.kind === "cane") return caneMobilityAidConstruction(params, seed);
  if (params.kind === "walker")
    return walkerMobilityAidConstruction(params, seed);
  return infusionStandMobilityAidConstruction(params, seed);
}
