import {
  AutoMovieEngineMotionChain,
  type IAutoMovieEngineMotionChainHinges,
  type IAutoMovieEngineMotionChainWaveSerpenoid,
  type IAutoMovieEngineKernelError,
} from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import { serpentine as serpentineImplementation } from "../internal/nonhuman-propulsion/snake-motion/serpentine";
import { serpentinePose as serpentinePoseImplementation } from "../internal/nonhuman-propulsion/snake-motion/serpentinePose";

/** Action templates for snake bodies. */
export namespace AutoMovieMotionSnake {
  /** A posed or held snake and the findings from preparing its wave. */
  export type ISerpentinePoseResult<Link extends string> = IAutoMovieResult<
    IAutoMovieMotionEntityPlan<Link>,
    IAutoMovieEngineKernelError<IAutoMovieEngineMotionChainHinges.RefusalKind | "clock">
  >;

  /** Link lengths and the authored wave, with the ground plane selected by the action. */
  export type ISerpentine = Omit<
    IAutoMovieEngineMotionChainWaveSerpenoid,
    "type" | "plane"
  >;

  /**
   * A serpentine wave played on a snake's own hinges, at a fixed placement
   * over a film window.
   */
  export interface ISerpentinePose<Link extends string> extends ISerpentine {
    /**
     * The snake, such as a lowered archetype, facing its root's `+Z`, with
     * every joint off the chain fixed or left at rest.
     */
    entity: IAutoMovieEntity<Link>;

    /**
     * The body's hinges, head to tail, one fewer than `links`: the first
     * rides the root and each other the one ahead, each turning about the
     * root's `+Y`, as `AutoMovieArchetypeSnake` hangs them.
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
   * Undulate a snake laterally with its head anchored.
   *
   * Use metres from head to tail, degrees for winding, hertz for frequency,
   * turns for entry phase and inverse metres for curvature bias. Zero
   * winding and bias hold a straight body.
   *
   * `at(t)` reads leading link frames in XZ with +Z pointing forward and
   * the head at the origin. Stage world travel separately. Ground-driven
   * advance and contacts require coupling the wave to a course and substrate.
   * Use {@link serpentinePose} to play the wave on a snake entity's hinges.
   *
   * @param props Body lengths and wave settings for the shot.
   * @returns The prepared chain or the wave kernel's refusal and correction.
   * @see {@link AutoMovieEngineMotionChain.wave} for admission and sampling.
   * @see {@link https://doi.org/10.1186/s40638-014-0003-6 | Hirose's serpenoid curve in Rezapour et al. (2014), equations 43–44}
   */
  export function serpentine(
    props: ISerpentine,
  ): ReturnType<typeof AutoMovieEngineMotionChain.wave> {
    return serpentineImplementation(props);
  }

  /**
   * Play the serpentine wave of {@link serpentine} on a snake's own hinges.
   *
   * The root turns about the head as the wave's first link turns, and each
   * hinge by the turn between the links on either side of it. The serpenoid
   * keeps every link's length, so every hinge and the tail lie on the wave,
   * with the head anchored where the placement rests it. `links` are the
   * snake's own at rest: the head's link from the snout to the first hinge,
   * each gap between hinges, and the last hinge to the tail's tip. World
   * travel and ground contact are staged separately. The plan holds its first
   * and last poses outside its window.
   *
   * @param props The snake, its hinges, the wave, its placement and window.
   * @returns The snake's plan and any findings about its wave, hinges, or clock.
   *   A refused wave holds the authored placement.
   * @throws {RangeError} When the entity's rig is not an admissible tree.
   * @see {@link AutoMovieEngineMotionChain.hinges} for the binding.
   */
  export function serpentinePose<Link extends string>(
    props: ISerpentinePose<Link>,
  ): ISerpentinePoseResult<Link> {
    return serpentinePoseImplementation(props);
  }
}
