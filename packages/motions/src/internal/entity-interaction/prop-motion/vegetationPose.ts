import type { AutoMovieEngineWind } from "@automovie/engine";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import { prepareVegetationPose } from "../prepareVegetationPose";

/**
 * Pose a rigid branch link using the prepared bend's tip direction.
 *
 * The hinge has to align with either direction of the world bend axis
 * within the film angular resolution. The root holds its supplied frame.
 * The plan holds the first and last joint values outside the film window.
 * The link shows the tip tangent as a rotation about the branch's fixed
 * base. Use {@link vegetation} for the beam's curved tip displacement.
 *
 * @param props The fixed entity placement, one hinge, material, wind and window.
 * @returns The articulated plan or a refusal for its clock, hinge, branch or wind.
 * @throws {RangeError} If the entity rig or its rigid placement is malformed.
 * @see AutoMovieEngineWind.sway
 * @mechanics delegated
 * @evidence contracts/development/common.md#meaningful-documentation Names the angular fit, fixed root, boundary ownership and the rigid link's tip-tangent representation.
 * @evidence contracts/development/implementation.md#principled-implementation Maps the Engine's signed tip turn to the admitted hinge axis in the displayed rig.
 * @evidence contracts/development/implementation.md#efficient-algorithms Binds the rest frame, axis sign, wind response and held ends once.
 */
export function vegetationPose<Link extends string>(
  props: AutoMovieMotionProp.IVegetationPose<Link>,
): AutoMovieMotionProp.IRootResult<Link, AutoMovieEngineWind.RefusalKind | "hinge" | "clock"> {
  return prepareVegetationPose<Link>(props, [props]);
}
