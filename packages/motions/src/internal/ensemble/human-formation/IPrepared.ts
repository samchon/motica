import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanFormation,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AssignRule as HumanFormationAssignRule } from "./AssignRule";

/**
 * A formation prepared for reading: its frame laid once, then its frame and
 * slots read at any film second in closed form.
 */
export interface IPrepared {
  /**
   * The formation.
   */
  formation: IAutoMovieMotionHumanFormation;

  /**
   * The film second the formation's frame comes to rest: a path frame's stop,
   * a trajectory's last sample; null for a fixed frame, which never moves, and
   * for a guide frame, whose guide's rest only the performance knows.
   */
  end: number | null;

  /**
   * The formation's frame at a film second: its origin and heading.
   *
   * @param t Film seconds.
   * @returns The origin, world metres, and the heading, degrees.
   */
  frame(
    t: number,
  ): IAutoMovieMotionHumanFormation.IFrameResult;

  /**
   * One slot's reader: its local place laid once, then moved into the frame at
   * a film second.
   *
   * @param index The slot.
   * @returns A slot reader or a finding naming an unavailable slot.
   */
  slot(
    index: number,
  ): IAutoMovieResult<(t: number) => IAutoMovieMotionHumanFormation.ISlot, IAutoMovieMotionError, null>;

  /**
   * A slot's way's reader, between two film seconds, sampled every `step`
   * seconds and at both ends: the samples a march's `via` or a timed
   * trajectory (`AutoMovieArchetypeTrajectory.timed`) takes.
   *
   * @param index The slot.
   * @returns The samples in time order from the first film second `start` to
   * the last, `end`, after it; `step` is seconds between samples, `SAMPLE`
   * when absent.
   *   Reports an invalid end or step before an unavailable slot.
   */
  path(
    index: number,
  ): (
    start: number,
    end: number,
    step?: number,
  ) => IAutoMovieResult<IAutoMovieMotionHumanFormation.ISample[], IAutoMovieMotionError, null>;

  /**
   * Which slot each member takes, read at a film second: in member order, or
   * the assignment of least total distance from where the members stand to the
   * slots (Kuhn's Hungarian method, the engine's `assignMinimumCost`).
   *
   * @param members Where each member stands, world metres.
   * @param rule `order` keeps member order; `nearest` minimises the total
   * distance.
   * @returns A reader for each member's slot, or a capacity finding.
   */
  assign(
    members: readonly IAutoMovieVector3[],
    rule: HumanFormationAssignRule,
  ): IAutoMovieResult<(t: number) => number[], IAutoMovieMotionError, null>;
}
