import type { IAutoMovieVector3 } from "@automovie/interface";

import { makeOvalCourse } from "../internal/course-geometry/makeOvalCourse";
import { measureOvalCourse } from "../internal/course-geometry/measureOvalCourse";
import { placeOnOvalCourse } from "../internal/course-geometry/placeOnOvalCourse";
import { sampleOvalLaneOvalCourse } from "../internal/course-geometry/sampleOvalLaneOvalCourse";
import { sampleOvalRailOvalCourse } from "../internal/course-geometry/sampleOvalRailOvalCourse";
import type { AutoMovieArchetypeManoeuvre } from "./AutoMovieArchetypeManoeuvre";
import type { AutoMovieArchetypeTrajectory } from "./AutoMovieArchetypeTrajectory";
import type { AutoMovieArchetype } from "./AutoMovieArchetype";

/**
 * An oval racecourse run counter-clockwise with the inner rail on the runners'
 * left: two straights joined by two semicircular turns, and a runner's race
 * plan of lane and speed over distance turned into a timed path.
 *
 * Distance is measured along the rail from the start of the home straight. A
 * runner `offset` metres out from the rail keeps the rail's distance parameter,
 * so on a turn it covers `(radius + offset) / radius` times the ground the rail
 * does.
 */
export namespace AutoMovieArchetypeOval {
  /** An oval's layout. */
  export interface IOval {
    /** The infield's middle on the floor, world metres. */
    centre: IAutoMovieVector3;

    /** The home straight's running direction, degrees about `+Y` from `+Z`. */
    heading: number;

    /**
     * Each straight's length, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    straight: number;

    /**
     * The rail's radius on each turn, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    radius: number;
  }

  /** One mark of a race plan. */
  export interface IMark {
    /** The rail distance of the mark, metres. */
    distance: number;

    /**
     * The runner's distance out from the rail there, metres, at least 0.
     *
     * @minimum 0
     */
    offset: number;

    /**
     * The runner's pace along the rail there, metres per second, positive.
     *
     * @exclusiveMinimum 0
     */
    speed: number;
  }

  /**
   * The oval about the origin of a lap at a turn radius, its home straight
   * toward `+Z`: the straights take what the two turns leave of the lap.
   *
   * @param lap The rail's length once round, metres, more than a full circle of
   *   the radius.
   * @param radius The rail's radius on each turn, metres, positive.
   * @returns The oval.
   */
  export function lapped(lap: number, radius: number): IOval {
    return makeOvalCourse(lap, radius);
  }

  /**
   * The rail's length once round, metres.
   *
   * @param oval The oval.
   * @returns Two straights and a full circle of the rail's radius.
   */
  export function length(oval: IOval): number {
    return measureOvalCourse(oval);
  }

  /**
   * The floor point at a rail distance and an offset out from the rail.
   *
   * @param oval The oval.
   * @param distance The rail distance, metres, taken round the oval.
   * @param offset The distance out from the rail, metres.
   * @returns The world point.
   */
  export function point(
    oval: IOval,
    distance: number,
    offset: number,
  ): IAutoMovieVector3 {
    return placeOnOvalCourse(oval, distance, offset);
  }

  /**
   * Points on the rail every `spacing` metres of it once round, the first at
   * the home straight's start.
   *
   * @param oval The oval.
   * @param spacing The distance between points, metres, positive; the last
   *   stretch is shorter when it does not divide the length.
   * @returns The points, without repeating the first.
   */
  export function rail(oval: IOval, spacing: number): IAutoMovieVector3[] {
    return sampleOvalRailOvalCourse(oval, spacing);
  }

  /**
   * A runner's timed path from its race plan: lane offset and pace each linear
   * in rail distance between marks.
   *
   * @param archetype The name a refusal carries.
   * @param oval The oval.
   * @param marks The plan, at least two marks with increasing distances.
   * @param start The film second the runner is at the first mark.
   * @param step Seconds between samples, positive.
   * @param range The gallop's admitted ground speeds.
   * @returns The samples from the first mark to the last.
   * The failure reports these input findings. On `marks[i]` for a distance not after
   *   the one before, a negative offset, or a pace whose ground speed, on a
   *   turn at that offset, leaves the range, giving the paces the range allows
   *   there.
   */
  export function lane(
    archetype: string,
    oval: IOval,
    marks: readonly IMark[],
    start: number,
    step: number,
    range: AutoMovieArchetypeManoeuvre.ISpeedRange,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.ISample[]> {
    return sampleOvalLaneOvalCourse(archetype, oval, marks, start, step, range);
  }
}
