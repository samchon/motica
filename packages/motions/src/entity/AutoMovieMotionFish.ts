import {
  AutoMovieEngineMotionChain,
  type IAutoMovieEngineMotionChainHinges,
  type IAutoMovieEngineMotionChainWaveTransverse,
  type IAutoMovieEngineKernelError,
} from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  bodyTail as bodyTailImplementation,
  bodyTailPose as bodyTailPoseImplementation,
} from "../internal/nonhuman-propulsion/fish";

/** Body-wave actions for fish and eels. */
export namespace AutoMovieMotionFish {
  /** A posed or held fish and the findings from preparing its wave. */
  export type IBodyTailPoseResult<Link extends string> = IAutoMovieResult<
    IAutoMovieMotionEntityPlan<Link>,
    IAutoMovieEngineKernelError<IAutoMovieEngineMotionChainHinges.RefusalKind | "clock">
  >;

  /** Head-to-tail link lengths and a lateral wave in the body's own frame. */
  export type IBodyTail = Omit<
    IAutoMovieEngineMotionChainWaveTransverse,
    "type" | "plane"
  >;

  /**
   * A body wave played on a fish's own hinges, at a fixed placement over a
   * film window.
   */
  export interface IBodyTailPose<Link extends string> extends IBodyTail {
    /**
     * The fish, such as a lowered archetype, facing its root's `+Z`, with
     * every joint off the chain fixed or left at rest.
     */
    entity: IAutoMovieEntity<Link>;

    /**
     * The body's hinges, head to tail, one fewer than `links`: the first
     * rides the root and each other the one ahead, each turning about the
     * root's `+Y`, as `AutoMovieArchetypeFish` hangs them.
     */
    hinges: readonly Link[];

    /** The root's world frame at rest. */
    placement: IAutoMovieRigidTransform;

    /** The film second the wave starts; the plan holds its first pose before. */
    start: number;

    /** The film second it ends, after `start`; the plan holds its last pose after. */
    end: number;
  }

  /**
   * Drive a lateral body wave with the head anchored.
   *
   * A broad envelope swims anguilliform; one concentrated toward the tail
   * swims subcarangiform to thunniform; one zero through the last link's
   * leading point swims ostraciiform. Lengths and amplitudes are in metres,
   * and the envelope is nonnegative and zero at the head. Positive hertz sends
   * the wave tailward. Phase is in turns at film second zero, zero by default.
   *
   * In XZ with +Z ahead, `at(t)` reads leading link frames, `stretch(t)`
   * spans the displaced endpoints at fixed axial stations and `rate(t)`
   * reads local velocities. World travel, propulsion and ray swimming's
   * pectoral-fin surface are staged separately. Use {@link bodyTailPose} to
   * play the wave on a fish entity's hinges.
   *
   * @param props The link lengths, wave timing and amplitude envelope.
   * @returns The prepared chain or the wave kernel's refusal and correction.
   * @see {@link AutoMovieEngineMotionChain.wave} for preparation and sampling.
   * @see {@link https://doi.org/10.1109/48.757275 | Sfakiotakis et al., body-and-tail and paired-fin modes}
   * @see {@link https://doi.org/10.1186/s40638-014-0015-2 | Chowdhury et al., body-wave envelope}
   */
  export function bodyTail(
    props: IBodyTail,
  ): ReturnType<typeof AutoMovieEngineMotionChain.wave> {
    return bodyTailImplementation(props);
  }

  /**
   * Play the lateral body wave of {@link bodyTail} on a fish's own hinges.
   *
   * The root turns about the head as the wave's first link turns, and each
   * hinge by the turn between the links on either side of it, so the body
   * takes the wave's shape with the head anchored where the placement rests
   * it. `links` are the fish's own at rest: the head's link from the snout to
   * the first hinge, each gap between hinges, and the last hinge to the tail's
   * tip. Rigid links keep their lengths while the wave's chords stretch, so the
   * tail lies short of the wave's stations by that stretch. World travel is
   * staged separately. The plan holds its first and last poses outside its
   * window.
   *
   * @param props The fish, its hinges, the wave, its placement and window.
   * @returns The fish's plan and any findings about its wave, hinges, or clock.
   *   A refused wave holds the authored placement.
   * @throws {RangeError} When the entity's rig is not an admissible tree.
   * @see {@link AutoMovieEngineMotionChain.hinges} for the binding.
   */
  export function bodyTailPose<Link extends string>(
    props: IBodyTailPose<Link>,
  ): IBodyTailPoseResult<Link> {
    return bodyTailPoseImplementation(props);
  }
}
