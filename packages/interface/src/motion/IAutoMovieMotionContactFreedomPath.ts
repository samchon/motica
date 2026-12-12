import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";

/**
 * A grip round a run that may move while it is held (a rein, a rope, a
 * handrail): the hand rolls freely about the run and slides along it
 * within the run's usable length, as {@link IAutoMovieMotionContactFreedomCylinder} with a
 * {@link ICylinder.slide} does, but on a frame read again at every second.
 *
 * At each second the grip resolves it in closed form to that cylinder: the
 * axis is the run's direction at the point nearest the hand, in the hand's
 * frame, and the slide reaches the run's ends from that point. The planner
 * therefore never reads a path itself.
 *
 * Use it where the held run moves with its owner (a horse's head, a
 * swaying rope). For a fixed bar, declare {@link IAutoMovieMotionContactFreedomCylinder} directly.
 */
export interface IAutoMovieMotionContactFreedomPath {
  /** The variant's tag. */
  type: "path";

  /**
   * The run's frame, read at every second: its origin is the middle of the
   * run and its +X the run's direction there, as for an affordance
   * (`AutoMovieAffordanceKind`).
   */
  along: IAutoMovieMotionFrameTarget;

  /**
   * The run's usable length, metres, positive, centred on the frame's
   * origin: the hand may slide half of it either way.
   *
   * @exclusiveMinimum 0
   */
  length: number;
}
