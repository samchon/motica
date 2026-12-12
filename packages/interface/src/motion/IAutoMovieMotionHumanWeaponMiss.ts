/**
 * A choreographed miss, the stage blow that sells a hit without touching:
 * the effector's path passes across in front of the target, `clearance`
 * from its surface at `at`, follows through, and no weapon is offered. The
 * part emits `passed` at `at`, so a partner's reaction and its knap land on
 * that instant. A real exchange's miss is not authored: it comes from a
 * `stop` whose weapon meets nothing because the partner slipped.
 */
export interface IAutoMovieMotionHumanWeaponMiss {
  /** The variant's tag. */
  type: "miss";

  /**
   * The gap between the effector and the target's surface where the path
   * passes nearest, metres; positive. Stage sources disagree, so the
   * choreography states it: a face blow misses by 0.15 to 0.2 m or more
   * (Liles), by no more than 0.1 to 0.15 m so it still reads as a hit
   * (Lecure), and never nearer than an outstretched hand span from the chin
   * or nose (BYU Theatre Education); a swing over a duck passes 0.2 to
   * 0.3 m above the head.
   *
   * @exclusiveMinimum 0
   */
  clearance: number;
}
