import type { AutoMovieEngineWind } from "@automovie/engine";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import { prepareVegetationPose } from "../prepareVegetationPose";

/**
 * Pose sibling branch hinges in one fixed entity and one shot wind field.
 *
 * Each hinge follows the beam's tip tangent at its own world rest placement.
 * All joint travels share the film clock and hold their boundary values
 * outside it. The link-addressed channels follow Godot 7c97c297,
 * `scene/resources/animation.cpp`, `Animation::track_set_path`.
 *
 * @param props The fixed placement, sibling hinges, wind and film window.
 * @returns The articulated plan or a refusal for its clock, wind, beam,
 *   duplicate link, different parent or inadmissible hinge.
 * @throws {RangeError} If the entity rig or its rigid placement is malformed.
 * @see vegetationPose
 * @mechanics delegated
 * @evidence contracts/development/common.md#meaningful-documentation Specifies independent link travels, their shared clock and held endpoints.
 * @evidence contracts/development/implementation.md#principled-implementation Requires sibling hinges on a fixed parent and applies each branch's signed world-wind response through its own joint.
 * @evidence contracts/development/implementation.md#efficient-algorithms Reads the required rest frames together and binds every branch to the same prepared wind field.
 */
export function vegetationSiblingPose<Link extends string>(
  props: AutoMovieMotionProp.IVegetationSiblingPose<Link>,
): AutoMovieMotionProp.IRootResult<Link, AutoMovieEngineWind.RefusalKind | "hinge" | "clock" | "duplicate" | "non-sibling"> {
  return prepareVegetationPose<Link>(props, props.branches);
}
