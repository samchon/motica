import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBaseClimbBranches,
  IAutoMovieMotionHumanBaseClimbLadder,
  IAutoMovieMotionHumanClimbLadder,
} from "@automovie/interface";

import { ladderTreeClimbClimbLadder } from "../internal/ladder-tree-climb/ladderTreeClimbClimbLadder";
import { ladderTreeClimbClimbLadderAccess } from "../internal/ladder-tree-climb/ladderTreeClimbClimbLadderAccess";
import { ladderTreeClimbClimbTree } from "../internal/ladder-tree-climb/ladderTreeClimbClimbTree";
import { ladderTreeClimbDropFromBranch } from "../internal/ladder-tree-climb/ladderTreeClimbDropFromBranch";

/** Action templates for ladder and tree climbing. */
export namespace AutoMovieMotionHumanLadderTreeClimb {
  /** A staged descent from an existing branch hang to level ground. */
  export interface IBranchDrop {
    /** Seconds to keep the entry grips before release. Zero releases on entry. */
    holdSeconds: number;

    /**
     * Positive seconds from release through the landing hold.
     *
     * @exclusiveMinimum 0
     */
    dropSeconds: number;

    /** World Y of the body root when standing on the Y = 0 floor, in metres. */
    landingRootHeight: number;
  }

  /**
   * Release a branch hang and descend to the floor on a vertical wire route.
   *
   * Enter hanging from the branch with both feet unplanted. The entry grips
   * end at `release`, the decisive cue. The root descends on the minimum-jerk
   * clock of {@link AutoMovieMotionHumanBase.fly}. Both feet plant at
   * `land` and hold through `arrive`. The ending base is standing.
   * Skill, seed and tempo preserve both authored phase durations.
   *
   * @param context The displayed hang and the authored drop and landing.
   * @returns The prepared drop with entry grip and landing plant windows.
   * @throws {Error} `base` on `base` for an entry other
   *   than hanging. `parameter` on `holdSeconds` or `dropSeconds` outside
   *   their ranges, on `entry.root.y` at or below the landing root height,
   *   or on `land` when the landing root is off standing height.
   * @see https://github.com/samchon/automovie/issues/4440
   * @see https://doi.org/10.1523/JNEUROSCI.05-07-01688.1985
   * @mechanics delegated
   */
  export function dropFromBranch(
    context: IAutoMovieMotionHumanActionContext<IBranchDrop>,
  ): ReturnType<typeof ladderTreeClimbDropFromBranch> {
    return ladderTreeClimbDropFromBranch(context);
  }

  /** A fixed ladder route between the floor and an upper landing. */
  export interface ILadderAccess {
    /** The fixed ladder with numbered rungs and a bar on each side. */
    ladder: string;

    /** Whole rungs below the landing, positive for ascent and negative for descent. */
    rungs: number;

    /** The fixed upper surface, whose direction agrees with the rung count. */
    landing: IAutoMovieMotionHumanClimbLadder.ILanding;

    /** Authored seconds, at least the duration returned by `Base.measureClimb`. */
    seconds: number;
  }

  /** A climb between holds on a fixed ladder. */
  export interface ILadderClimb extends Omit<
    IAutoMovieMotionHumanBaseClimbLadder,
    "type" | "landing"
  > {
    /** Authored seconds, at least the duration returned by `Base.measureClimb`. */
    seconds: number;
  }

  /** A climb from ground to a tree branch or from the branch back to ground. */
  export interface ITreeClimb extends Omit<
    IAutoMovieMotionHumanBaseClimbBranches,
    "type"
  > {
    /** Authored seconds, at least the duration returned by `Base.measureClimb`. */
    seconds: number;
  }

  /**
   * Climb between the floor and a named landing using both hands.
   *
   * Enter standing and facing the ladder from its departure surface. The
   * hands take the rungs and the two rails supporting the top transfer. The
   * feet change supports one at a time. The route emits its stance cues and
   * `move<n>` contact arrivals, ending on two feet with both hands free.
   * The authored seconds are fixed across tempo changes.
   *
   * @param context The standing entry, fixed ladder and landing, and climb clock.
   * @returns The prepared access with its grip and foot contact windows.
   * @throws {Error} `parameter` for an invalid rung count,
   *   direction or phase length, `affordance` for an incompatible ladder,
   *   landing or entry, or `reach` for an unreachable stance.
   * @see https://github.com/samchon/automovie/issues/4492
   * @mechanics delegated
   */
  export function climbLadderAccess(
    context: IAutoMovieMotionHumanActionContext<ILadderAccess>,
  ): ReturnType<typeof ladderTreeClimbClimbLadderAccess> {
    return ladderTreeClimbClimbLadderAccess(context);
  }

  /**
   * Move between holds on a fixed ladder using both hands.
   *
   * Ascend from the floor or descend from the entered ladder holds. The hand
   * contacts use the chosen rungs or rails, with rungs as the default. Finish
   * on the ladder or on the ground, according to the admitted course.
   *
   * @param context The entered stance, ladder, grip choice and authored clock.
   * @returns The prepared course with fixed cue seconds and limb contacts.
   * @throws {Error} For an incompatible ladder or entry,
   *   unreachable holds, an invalid rung count, or insufficient seconds.
   * @see https://github.com/samchon/automovie/issues/4492
   * @mechanics delegated
   */
  export function climbLadder(
    context: IAutoMovieMotionHumanActionContext<ILadderClimb>,
  ): ReturnType<typeof ladderTreeClimbClimbLadder> {
    return ladderTreeClimbClimbLadder(context);
  }

  /**
   * Climb a fixed tree using both hands and its declared branch supports.
   *
   * Start on the ground to climb to a branch. To descend, enter with both
   * feet on the same branch and select `ground`. The final two plants retain
   * their supports through the authored end.
   *
   * @param context The entered stance, tree, destination and authored clock.
   * @returns The prepared course with fixed cue seconds and limb contacts.
   * @throws {Error} For an incompatible tree or entry,
   *   unreachable branch holds, or insufficient seconds.
   * @see https://github.com/samchon/automovie/issues/4537
   * @mechanics delegated
   */
  export function climbTree(
    context: IAutoMovieMotionHumanActionContext<ITreeClimb>,
  ): ReturnType<typeof ladderTreeClimbClimbTree> {
    return ladderTreeClimbClimbTree(context);
  }
}
