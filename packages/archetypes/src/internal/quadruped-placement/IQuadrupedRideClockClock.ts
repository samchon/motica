import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import type { QuadrupedRideClockTimingReader } from "./QuadrupedRideClockTimingReader";

/*
 * Clock continuation for strides already selected by the shared quadruped ride.
 * Requested speeds remain the ride's strict admission responsibility. This
 * owner distinguishes a virtual foot landing from a new locomotion request.
 */
/**
 * The active trajectory interval and a reader for an already committed gait.
 */
export interface IQuadrupedRideClockClock {
  /**
   * Trajectory start, film seconds, including its authored cue offset.
   */
  start: number;
  /**
   * Trajectory end, film seconds.
   */
  end: number;
  /**
   * The trajectory end on the hoof clock after removing stationary intervals.
   */
  movingEnd: number;
  /**
   * Remove elapsed stopped time from the film second.
   */
  movingAt: (t: number) => number;
  /**
   * Read the first film second at which the moving clock reaches a value.
   */
  filmAt: (t: number) => number;
  /**
   * Read timing context at a film second, holding the nearest trajectory
   * boundary. Spatial placement still reads the original plan at its original
   * second.
   */
  at: (t: number) => AutoMovieArchetypeTrajectory.IState;
  /**
   * Read an already committed gait's clock at a film second. Unsupported gaps
   * and speed-availability handover gaps remain refusals.
   */
  timing: Readonly<Record<AutoMovieArchetypeQuadrupedGait.Gait, QuadrupedRideClockTimingReader>>;
}
