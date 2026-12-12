import type {
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { sailPlane } from "../internal/motion-sail/sailPlane";
import { sailPrepareWake } from "../internal/motion-sail/sailPrepareWake";
import { sailSteady } from "../internal/motion-sail/sailSteady";
import { sailTurn } from "../internal/motion-sail/sailTurn";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";
import type { AutoMovieEngineMotionProfile } from "./AutoMovieEngineMotionProfile";

/**
 * A sailing hull's speed, heel and manoeuvres, and a motorboat's planing
 * attitude and wake.
 *
 * Use it to choose a hull's speed and tilt, then drive it with a `hull`
 * vehicle. For waves under it use `AutoMovieEngineWaterSurface`, and for
 * buoyancy `AutoMovieEngineMotionHydrodynamics`.
 *
 * Skill and seed change nothing here.
 */
export namespace AutoMovieEngineMotionSail {
  /** One sail. */
  export interface ISailPlan {
    /**
     * The area, square metres, positive.
     *
     * @exclusiveMinimum 0
     */
    area: number;

    /**
     * The centre of effort above the waterline, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    height: number;

    /** The least angle to the wind it draws at, degrees; 25 when absent. */
    luff?: number;
  }

  /** A sailing hull. */
  export interface IHull {
    /**
     * The displaced mass, kilograms, positive.
     *
     * @exclusiveMinimum 0
     */
    mass: number;

    /**
     * The waterline's length, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    length: number;

    /**
     * The waterline's beam, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    beam: number;

    /**
     * The wetted area, square metres, positive.
     *
     * @exclusiveMinimum 0
     */
    wetted: number;

    /**
     * The metacentric height, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    metacentre: number;

    /**
     * The keel's area, square metres, positive.
     *
     * @exclusiveMinimum 0
     */
    keel: number;

    /**
     * The keel's centre below the waterline, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    depth: number;

    /** The heel it capsizes past, degrees, 0 to 180. */
    vanishing: number;
  }

  /** A hull under sail on one heading. */
  export interface ISail {
    /** The hull. */
    hull: IHull;

    /** The sails, at least one. */
    sails: readonly ISailPlan[];

    /** The true wind, world metres per second, along the way it blows. */
    wind: IAutoMovieVector3;

    /** Degrees about +Y from +Z toward +X. */
    heading: number;

    /** The water's density, kilograms per cubic metre; fresh when absent. */
    density?: number;
  }

  /** A steady state under sail. */
  export interface ISteady {
    /** Metres per second ahead. */
    speed: number;

    /** The slip to leeward, degrees, positive to port. */
    leeway: number;

    /** Degrees, positive with the left side up. */
    heel: number;

    /** The boom's angle from the centreline, degrees, positive to the left. */
    boom: number;

    /** The apparent wind, world metres per second. */
    apparent: IAutoMovieVector3;

    /** The sail force, newtons, world. */
    force: IAutoMovieVector3;

    /** The side the boom lies on; its change is a tack or a jibe. */
    tack: "port" | "starboard";
  }

  /** A manoeuvre through the wind. */
  export interface ITurn {
    /** Inputs to the steady sailing state before the turn. */
    before: ISail;

    /** The heading after it, degrees. */
    heading: number;

    /** The film second the helm goes over. */
    start: number;

    /**
     * The turning speed, degrees per second, positive.
     *
     * @exclusiveMinimum 0
     */
    rate: number;

    /**
     * Degrees a second squared the turn may start and end with, positive.
     *
     * @exclusiveMinimum 0
     */
    acceleration: number;
  }

  /** A manoeuvre by time. */
  export interface ITurnPlan {
    /** A bow through the wind is a tack, and a stern a jibe. */
    type: "tack" | "jibe";

    /** The film second the boom crosses. */
    crossing: number;

    /** The film second it ends. */
    end: number;

    /** The steady figures at a film second, with the heading turned through. */
    at: (t: number) => ITurnState;
  }

  /** A manoeuvre at one second. */
  export interface ITurnState extends ISteady {
    /** Degrees about +Y from +Z toward +X. */
    heading: number;
  }

  /** A hard-chine hull at speed. */
  export interface IPlane {
    /**
     * The mass, kilograms, positive.
     *
     * @exclusiveMinimum 0
     */
    mass: number;

    /**
     * The chine beam, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    beam: number;

    /** The bottom's rise from keel to chine, degrees, 0 to 60. */
    deadrise: number;

    /** Static keel immersion at the longitudinal centre of mass, metres. */
    draft: number;

    /**
     * The centre of mass ahead of the transom, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    centre: number;

    /**
     * The speed, metres per second, positive.
     *
     * @exclusiveMinimum 0
     */
    speed: number;

    /** The water's density, kilograms per cubic metre; fresh when absent. */
    density?: number;
  }

  /** A planing attitude. */
  export interface IPlaning {
    /** Running bow-up keel angle relative to the waterline, degrees. */
    trim: number;

    /** Rise of the keel station below the centre of mass from rest, metres. */
    rise: number;

    /** The wetted keel length, metres. */
    wetted: number;

    /** The resistance, newtons. */
    resistance: number;
  }

  /** A hull's wake pattern behind it in deep water. */
  export interface IWake {
    /**
     * The speed, metres per second, positive.
     *
     * @exclusiveMinimum 0
     */
    speed: number;

    /**
     * The hull's waterline length, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    length: number;

    /** The bow crest's amplitude before shoulder depression and low-speed fade, metres. */
    height: number;
  }

  /** Why a hull is refused. */
  export type RefusalKind = "size" | "luff" | "capsize" | "speed" | "porpoise";

  /**
   * Solves the speed, leeway and heel a hull settles at on one heading.
   *
   * See hrosailing c5ac7569070663f701f83b9c7d09eafa81a4f541, Apache-2.0,
   * `hrosailing/core/computing.py`, `convert_true_wind_to_apparent`.
   * Uses a flat plate sheeted halfway to the true wind, quadratic hull and keel
   * drag, and metacentric righting. These are visual equilibrium estimates.
   *
   * @param props The hull, sails, wind and heading.
   * @returns The steady state, or a refusal: `size` (axis `hull` or `sails[i]`)
   *   with a figure not positive: give one that is; `luff` (axis `heading`) too
   *   close to the wind: use one in `feasible`; `capsize` (axis `sails`) past
   *   `vanishing`: reef the sails or bear away.
   */
  export function steady(
    props: ISail,
  ): IAutoMovieResult<ISteady, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(sailSteady(props));
  }

  /**
   * Plans a tack or a jibe from one heading to another.
   *
   * The heading runs on `AutoMovieEngineMotionProfile`, and the boom crosses as
   * the wind passes the bow or the stern.
   *
   * Blends the endpoint attitudes through an upright boom crossing. Peak
   * centripetal acceleration bounds the additional quasi-static heel.
   *
   * @param props The state before, the heading after and the turn.
   * @returns The manoeuvre, or a refusal: `luff` (axis `heading`) too close to
   *   the wind: use one in `feasible`; `capsize` (axis `rate`) past
   *   `vanishing`: turn slower.
   */
  export function turn(
    props: ITurn,
  ): IAutoMovieResult<ITurnPlan, IAutoMovieEngineKernelError<RefusalKind | AutoMovieEngineMotionProfile.ProfileRefusal>, null> {
    const result: ReturnType<typeof sailTurn> = sailTurn(props);
    return "errors" in result ? result : admitKernelResult(result);
  }

  /**
   * Solves the trim, rise and resistance of a hard-chine hull at speed.
   *
   * See OpenPlaning 8c2550ec34d1ff9d2322ff05a65406a53fc940f3, MIT,
   * `openplaning/openplaning.py`, `PlaningBoat.get_steady_trim` and
   * `check_porpoising`. Its porpoising chart covers 0 to 20 degrees of
   * deadrise. Pressure acts under the centre of mass. Resistance includes
   * pressure drag and smooth-plate friction. Rise is the static draft minus
   * the running immersion at the same keel station.
   *
   * @see {@link https://www.ittc.info/media/11780/75-02-02-01.pdf | ITTC resistance test, section 3.3.3}
   *
   * @param props The hull and its speed.
   * @returns The attitude, or a refusal: `size` (axis `mass`, `beam`,
   *   `deadrise`, `centre`, `density` or `draft`) out of range: fix it; `speed` (axis `speed`)
   *   outside planing's range: use one in `feasible`; `porpoise` (axis
   *   `centre`) for an unstable trim: move the mass ahead.
   */
  export function plane(
    props: IPlane,
  ): IAutoMovieResult<IPlaning, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(sailPlane(props));
  }

  /**
   * Prepares the elevation of a straight-running hull's wake.
   *
   * A visual approximation combines transverse and divergent crests, a bow
   * crest and a shoulder trough. Its wake arms follow the 19.47-degree Kelvin
   * wedge with finite-width envelopes. Beam is `length / 3.8`.
   *
   * @param props The hull and its constant speed.
   * @returns A reader of a point in hull coordinates, metres from midships
   *   with +Z ahead. It returns elevation above still water in metres.
   */
  export function prepareWake(
    props: IWake,
  ): (point: IAutoMovieVector3) => number {
    return sailPrepareWake(props);
  }
}
/* OpenPlaning, 8c2550ec34d1ff9d2322ff05a65406a53fc940f3
MIT License

Copyright (c) 2021–2025, Esteban L. Castro-Feliciano

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice (including the next paragraph) shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
*/
