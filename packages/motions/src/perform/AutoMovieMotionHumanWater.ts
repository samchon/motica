import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanSwimImmersed,
  IAutoMovieMotionHumanWater,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareFloat as humanWaterPrepareFloat } from "../internal/aquatic-motion/human-water/prepareFloat";
import { prepareStroke as humanWaterPrepareStroke } from "../internal/aquatic-motion/human-water/prepareStroke";
import { prepareSum as humanWaterPrepareSum } from "../internal/aquatic-motion/human-water/prepareSum";
import { prepareImmersedSwim } from "../internal/surface-swim/prepareImmersedSwim";

/**
 * Prepare buoyancy, drag, float height and stroke travel in still water.
 *
 * Each segment displaces water as a sphere of its colliders' combined volume
 * at its posed centre of mass. Quadratic drag scales with its immersed volume
 * fraction and opposes its velocity relative to the water.
 *
 * @see https://github.com/jrouwe/JoltPhysics/blob/7f019b736a52c6ab2585583d588308cd50615292/Jolt/Physics/Collision/Shape/SphereShape.cpp#L166
 */
export namespace AutoMovieMotionHumanWater {
  /**
   * Prepare a swimmer's trim and travel from the first immersed shape.
   *
   * A supine swimmer holds the first shape and coasts head first under
   * quadratic drag. A prone breaststroke starts from rest and moves along
   * the entry heading at fixed trim. Limb drag is integrated during
   * preparation. Water entry, free heave, rotation and added mass require a
   * separate action or model.
   *
   * @param context The immersed swimmer, still water, duration and chosen act.
   * @returns A base with no rigid supports and cues on the action's clock, or
   *   findings for the entry, duration, speed or buoyant support.
   * @see https://doi.org/10.1299/jfst.2.56 Nakashima et al. (2007), section 2.
   */
  export function prepareImmersed(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSwimImmersed>,
  ): ReturnType<typeof prepareImmersedSwim> {
    return prepareImmersedSwim(context);
  }

  /**
   * Prepare a force reader for a posed body moving at one velocity.
   *
   * A fin adds drag normal to the sole when its foot is at or below the
   * surface. Edgewise motion contributes no fin drag.
   *
   * @param body The body.
   * @param water The water plane, density and optional fin blade area.
   * @returns A reader of the posed bones and the body's velocity relative to
   *   the water in world m/s. Supply the bones of every positive-volume segment.
   */
  export function prepareForces(
    body: IAutoMovieMotionHumanBody,
    water: IAutoMovieMotionHumanWater,
  ): (
    bones: IAutoMovieResolvedBones,
    velocity: IAutoMovieVector3,
  ) => IAutoMovieMotionHumanWater.ISum {
    return humanWaterPrepareSum(body, water);
  }

  /**
   * Prepare the buoyant trim of a still posed body.
   *
   * @param body The body whose weight is supported by buoyancy.
   * @param water The water.
   * @returns A reader of the posed bones. Add the admitted offset in metres
   *   to the root height. A negative offset lowers the body. If even full
   *   immersion cannot carry the body, the reader returns a density finding.
   */
  export function prepareFloat(
    body: IAutoMovieMotionHumanBody,
    water: IAutoMovieMotionHumanWater,
  ): ReturnType<typeof humanWaterPrepareFloat> {
    return humanWaterPrepareFloat(body, water);
  }

  /**
   * Prepare travel along a heading for one stroke starting from rest.
   *
   * The prescribed limb motion generates drag at each segment. The solve uses
   * the body's mass and constrains travel to the heading at the authored depth.
   * It models segment drag alone and omits fin propulsion, added mass, free
   * heave and rotation.
   *
   * @param body The swimming body.
   * @param water The water plane and density.
   * @returns A stroke planner. An admitted stroke reads
   *   `[distance, signed speed]` in metres and m/s over local seconds from zero
   *   to its duration. An invalid duration returns a finding.
   * @see https://doi.org/10.1299/jfst.2.56
   */
  export function prepareStroke(
    body: IAutoMovieMotionHumanBody,
    water: IAutoMovieMotionHumanWater,
  ): ReturnType<typeof humanWaterPrepareStroke> {
    return humanWaterPrepareStroke(body, water);
  }
}
