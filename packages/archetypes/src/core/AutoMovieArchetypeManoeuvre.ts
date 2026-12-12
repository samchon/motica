import type { IAutoMovieVector3 } from "@automovie/interface";

import { arcManoeuvreArchetype } from "../internal/trajectory/arcManoeuvreArchetype";
import { facingManoeuvreArchetype } from "../internal/trajectory/facingManoeuvreArchetype";
import { followManoeuvreArchetype } from "../internal/trajectory/followManoeuvreArchetype";
import { stationManoeuvreArchetype } from "../internal/trajectory/stationManoeuvreArchetype";
import { wheelManoeuvreArchetype } from "../internal/trajectory/wheelManoeuvreArchetype";
import type { AutoMovieArchetypeTrajectory } from "./AutoMovieArchetypeTrajectory";
import type { AutoMovieArchetype } from "./AutoMovieArchetype";

/**
 * Timed paths for mounted manoeuvres, as samples
 * `AutoMovieArchetypeTrajectory.timed` plans: a circular arc at an even rate, a
 * line wheeling about a centre, a station kept on a moving carrier, a place
 * kept behind a leader on its own path, and the windows in which a body faces a
 * target.
 *
 * Arcs and wheels are admitted against the speed range of the gait they are
 * ridden at, such as `AutoMovieArchetypeQuadrupedGait.range` gives, and refused
 * with the radii that range allows. Headings are degrees about `+Y` from `+Z`,
 * positive toward `+X`.
 */
export namespace AutoMovieArchetypeManoeuvre {
  /** A gait's admitted speeds. */
  export interface ISpeedRange {
    /** The slowest admitted speed, metres per second. */
    minimum: number;

    /** The fastest admitted speed, metres per second. */
    maximum: number;
  }

  /** A circular arc ridden at an even rate. */
  export interface IArc {
    /** The arc's centre on the floor, world metres. */
    centre: IAutoMovieVector3;

    /**
     * Its radius, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    radius: number;

    /** The bearing of the start from the centre, degrees about `+Y` from `+Z`. */
    bearing: number;

    /** The signed angle swept, degrees; positive turns the bearing toward `+X`. */
    sweep: number;

    /** The film second the arc begins. */
    start: number;

    /** The film second it ends, after `start`. */
    end: number;
  }

  /**
   * A line wheeling about a centre: its files on one ray from the centre, each
   * sweeping the same angle in the same time.
   */
  export interface IWheel {
    /** The wheel's centre on the floor, world metres. */
    centre: IAutoMovieVector3;

    /** The bearing of the files' ray from the centre, degrees. */
    bearing: number;

    /**
     * The radius of the file nearest the centre, the pivot flank, metres,
     * positive.
     *
     * @exclusiveMinimum 0
     */
    inner: number;

    /**
     * The distance from file to file along the ray, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    spacing: number;

    /** The number of files, at least one. */
    files: number;

    /** The signed angle the line wheels, degrees. */
    sweep: number;

    /** The film second the wheel begins. */
    start: number;

    /** The film second it ends. */
    end: number;
  }

  /** An interval of film seconds. */
  export interface IWindow {
    /** The first second. */
    from: number;

    /** The last second. */
    to: number;
  }

  /**
   * An arc's samples, every `step` seconds and at its end, admitted against a
   * gait's speeds.
   *
   * @param archetype The name a refusal carries.
   * @param arc The arc.
   * @param range The gait's admitted speeds.
   * @param step Seconds between samples, positive.
   * @returns The samples in time order.
   * The failure reports these input findings. On `radius` when the even speed, the
   *   swept length over the time, falls outside the range, with the radii that
   *   range allows over the same sweep and time; on `end` when the arc does not
   *   run forward.
   * Reports a nonpositive `step` as a finding.
   */
  export function arc(
    archetype: string,
    arc: IArc,
    range: ISpeedRange,
    step: number,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.ISample[]> {
    return arcManoeuvreArchetype(archetype, arc, range, step);
  }

  /**
   * A wheel's files' samples, the pivot flank's first.
   *
   * @param archetype The name a refusal carries.
   * @param wheel The wheel.
   * @param range The gait's admitted speeds.
   * @param step Seconds between samples, positive.
   * @returns Each file's samples.
   * The failure reports these input findings. On `inner` when a file's speed falls
   *   outside the range, with the inner radii for which every file stays inside
   *   it; on `files` for a count that is not a positive whole number.
   * Reports a nonpositive `step` as a finding.
   */
  export function wheel(
    archetype: string,
    wheel: IWheel,
    range: ISpeedRange,
    step: number,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.ISample[][]> {
    return wheelManoeuvreArchetype(archetype, wheel, range, step);
  }

  /**
   * The samples of a station kept on a moving carrier: a point fixed in the
   * carrier's frame, such as an escort beside a carriage's wheel.
   *
   * @param plan The carrier's trajectory.
   * @param offset The station in the carrier's frame, metres: `+X` its left,
   *   `+Z` ahead.
   * @param from The first film second.
   * @param to The last film second, after `from`.
   * @param step Seconds between samples, positive.
   * @returns The samples in time order.
   * Reports a nonpositive `step` as a finding.
   */
  export function station(
    plan: AutoMovieArchetypeTrajectory.IPlan,
    offset: IAutoMovieVector3,
    from: number,
    to: number,
    step: number,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.ISample[]> {
    return stationManoeuvreArchetype(plan, offset, from, to, step);
  }

  /**
   * The samples of a place kept a fixed distance behind a leader along the
   * leader's own path, as a string of animals tied head to tail follows its
   * lead.
   *
   * @param plan The leader's trajectory.
   * @param gap The distance behind along the path, metres, at least 0.
   * @param from The first film second.
   * @param to The last film second, after `from`.
   * @param step Seconds between samples, positive.
   * @returns The samples in time order; before the leader has gone `gap` the
   *   follower stands at the path's start.
   * Reports a nonpositive `step` as a finding.
   */
  export function follow(
    plan: AutoMovieArchetypeTrajectory.IPlan,
    gap: number,
    from: number,
    to: number,
    step: number,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.ISample[]> {
    return followManoeuvreArchetype(plan, gap, from, to, step);
  }

  /**
   * The windows in which a body on a trajectory faces a target within a half angle
   * of an aim direction, such as a rider loosing to the left.
   *
   * @param plan The body's trajectory.
   * @param target The target on the floor, world metres.
   * @param aim The aim's direction from the body's heading, degrees.
   * @param half The half angle of the window, degrees, positive.
   * @param from The first film second.
   * @param to The last film second, after `from`.
   * @param step Seconds between readings, positive.
   * @returns The windows in time order, their ends placed by bisection between
   *   readings.
   */
  export function facing(
    plan: AutoMovieArchetypeTrajectory.IPlan,
    target: IAutoMovieVector3,
    aim: number,
    half: number,
    from: number,
    to: number,
    step: number,
  ): IWindow[] {
    return facingManoeuvreArchetype(plan, target, aim, half, from, to, step);
  }
}
