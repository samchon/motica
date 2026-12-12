import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";

/**
 * Projected world motor goals and the largest adjustments from their authored
 * poses.
 */
export namespace IAutoMovieProjectPhysicalTargets {
  /**
   * World motor-goal poses projected onto the profile's fixed-pivot joint tree.
   *
   * Root placements are preserved; child anchors coincide and relative
   * rotations obey the declared coordinates. Maximum changes use metres and
   * radians. AutoMovieEnginePhysicalSimulation.prepareProjectTargets allocates
   * a new target record with detached root poses and newly reconstructed child
   * poses; authored inputs remain available. Missing targets and unreachable
   * parents return a finding and the available projected poses. These
   * adjustments describe motor goals.
   */
  export interface IResult {
    /**
     * New world bone-origin motor poses in metres/unit quaternions; roots
     * retain their authored placements.
     */
    targets: Record<string, IAutoMovieRigidTransform>;

    /**
     * Largest world child-origin displacement from its authored position,
     * metres; zero when no joint child moves.
     */
    maximumTranslation: number;

    /**
     * Largest shortest-arc world child orientation change from its authored
     * rotation, radians; zero when unchanged.
     */
    maximumRotation: number;
  }
}
