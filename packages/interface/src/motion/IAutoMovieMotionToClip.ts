import type { IAutoMovieNode } from "../core/IAutoMovieNode";
import type { IAutoMovieRestFrame } from "../pose/IAutoMovieRestFrame";
import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";
import type { IAutoMovieJointAxes } from "../skeleton/IAutoMovieJointAxes";
import type { IAutoMovieSkeleton } from "../skeleton/IAutoMovieSkeleton";
import type { IAutoMovieMotion } from "./IAutoMovieMotion";
import type { IAutoMovieMotionEntityPlan } from "./IAutoMovieMotionEntityPlan";
import type { IAutoMovieMotionKeyTolerance } from "./IAutoMovieMotionKeyTolerance";

/** Data and callback contracts shared by the MotionToClip operations. */
export namespace IAutoMovieMotionToClip {
  /**
   * Bake admitted clinical motion into general node tracks at a positive sample
   * rate, default 24 Hz, with matching rig clinical tables. Full local bone
   * rotations and rigid root translation/rotation reproduce FK at bake times;
   * bone/root scale is ignored as in resolvePose, expressions are omitted, and
   * inter-sample quaternion interpolation approximates clinical easing rather
   * than preserving it exactly.
   */
  export type IProps = {
    /** The humanoid motion to lower. */
    motion: IAutoMovieMotion;

    /** The rig the motion articulates; lowered to the returned nodes. */
    skeleton: IAutoMovieSkeleton;

    /**
     * Optional per-bone clinical-axis remap, as {@link resolvePose} takes; a
     * bone's own declared axes take precedence.
     */
    jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>;

    /** Optional per-bone rest-frame remap, as {@link resolvePose} takes. */
    restFrames?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>>;

    /** Bake samples per second. Defaults to `24`. */
    sampleRate?: number;

    /**
     * Optional key-reduction bound. Absent, every track keeps every bake
     * sample.
     *
     * Given, the reference grid is the bake grid plus the motion's own keyframe
     * times inside the clip, and each track keeps only the samples its channel
     * needs. Every grid sample stays within the bound of the track's playback:
     * geodesic angle against slerp for rotations, distance against linear
     * interpolation for the root translation. Both ends and the keyframe times
     * are always kept, and tracks may then differ in their times.
     */
    tolerance?: IAutoMovieMotionKeyTolerance;

    /**
     * Node-id prefix applied to every lowered node AND every clip channel ref
     * (root and bones alike). Defaults to `""`: the bare single-actor naming. A
     * multi-actor graph (see `sceneToNodes`) passes the placement prefix (e.g.
     * `"figureA/"`) so each actor's channels drive its own subtree.
     */
    nodePrefix?: string;
  };

  /** Bind an entity plan's root placement to a staged node's shot clock. */
  export interface IEntityProps<Link extends string = string> {
    /** Stable id of the resulting clip. */
    id: string;

    /** Display name of the clip, or omit to leave it unnamed. */
    name?: string;

    /** Id of the staged root node whose placement the plan drives. */
    node: string;

    /** The plan's film-second bounds, named instants and pose reader. */
    plan: Pick<
      IAutoMovieMotionEntityPlan<Link>,
      "start" | "end" | "instants" | "pose"
    >;

    /**
     * Finite shot bounds in film seconds. Keys are relative to `from`, with the
     * first key at the later of the shot start and the plan start. The default
     * is the plan's span. Supply a window for an unbounded plan.
     */
    window?: Pick<IAutoMovieMotionEntityPlan, "start" | "end">;

    /**
     * Finite positive samples per second, default 24. Use `null` to bake only
     * the active span's endpoints and the plan's exact instants inside it.
     *
     * @exclusiveMinimum 0
     */
    sampleRate?: number | null;

    /** Omit for a root-only clip. */
    links?: never;
  }

  /** Bind selected entity links to an admitted rigid prop articulation. */
  export interface IEntityArticulatedProps<
    Link extends string = string,
  > extends Omit<IEntityProps<Link>, "plan" | "links"> {
    /** The entity plan whose posed rig supplies the linked frames. */
    plan: IAutoMovieMotionEntityPlan<Link>;

    /** Unique links and their declared nodes, including each driven parent. */
    links: readonly IEntityLinkBinding<Link>[];
  }

  /** A planned link's address within a staged prop's declared articulation. */
  export interface IEntityLinkBinding<Link extends string = string> {
    /** Link id in the entity's rig. */
    link: Link;

    /**
     * The authored prop joint and its parent-relative rest transform. The bake
     * scopes its id to the root placement. A null parent attaches to that
     * placement. The placement and articulation use unit scale.
     */
    node: IAutoMovieNode;
  }
}
