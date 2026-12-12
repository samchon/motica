import type {
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareOrbitAscent } from "../internal/flight-motion/prepareOrbitAscent";
import { orbitDock } from "../internal/motion-orbit/orbitDock";
import { orbitLand } from "../internal/motion-orbit/orbitLand";
import { prepareKeplerOrbit } from "../internal/orbit/prepareKeplerOrbit";
import { prepareReadOrbitalElements } from "../internal/orbit/prepareReadOrbitalElements";
import type { IAutoMovieEngineMotionPlan } from "./IAutoMovieEngineMotionPlan";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/**
 * A spacecraft's path: orbit, launch, powered landing and docking.
 *
 * Positions are metres from the central body for an orbit, and world metres for
 * a launch or a landing. For a turn of the craft in place use
 * `AutoMovieEngineMotionAttitude.prepareSlew`.
 *
 * Skill and seed change nothing here.
 */
export namespace AutoMovieEngineMotionOrbit {
  /** Classical elements about a central body at the world origin. */
  export interface IElements {
    /** The semi-major axis, metres; negative for a hyperbola. */
    semiMajor: number;

    /** The eccentricity, 0 or more and not 1. */
    eccentricity: number;

    /** The inclination to the XZ plane, degrees, 0 to 180. */
    inclination: number;

    /** The ascending node about +Y from +Z toward +X, degrees. */
    node: number;

    /** The periapsis from the node, degrees. */
    periapsis: number;

    /** The true anomaly at the epoch, degrees. */
    anomaly: number;
  }

  /** An orbit to prepare. */
  export interface IOrbit {
    /** The elements. */
    elements: IElements;

    /** The film second the elements hold at. */
    epoch: number;

    /** The central body's gravitational parameter, cubic metres per second squared. */
    mu: number;
  }

  /** A state to find the orbit of. */
  export interface IState {
    /** World metres from the central body. */
    position: IAutoMovieVector3;

    /** Metres per second. */
    velocity: IAutoMovieVector3;
  }

  /** A prepared orbit. */
  export interface IOrbitPlan extends IAutoMovieEngineMotionPlan {
    /** Seconds a revolution takes; `Infinity` for a hyperbola. */
    period: number;

    /** The nearest distance, metres. */
    periapsis: number;

    /** The farthest distance, metres; `Infinity` for a hyperbola. */
    apoapsis: number;
  }

  /** One powered stage. */
  export interface IStage {
    /**
     * Its dry mass, kilograms, positive.
     *
     * @exclusiveMinimum 0
     */
    dry: number;

    /**
     * Its propellant, kilograms, positive.
     *
     * @exclusiveMinimum 0
     */
    propellant: number;

    /**
     * Its thrust, newtons, positive.
     *
     * @exclusiveMinimum 0
     */
    thrust: number;

    /**
     * Its specific impulse, seconds, positive.
     *
     * @exclusiveMinimum 0
     */
    impulse: number;
  }

  /** A launch over flat ground. */
  export interface IAscent {
    /** The pad, world metres. */
    pad: IAutoMovieVector3;

    /** The ignition's film second. */
    start: number;

    /** The stages, first to last, at least one. */
    stages: readonly IStage[];

    /** The payload, kilograms, not negative. */
    payload: number;

    /** Seconds from a nonfinal burnout to separation and next ignition; 0 when absent. */
    coast?: number;

    /** Degrees about +Y from +Z toward +X the rocket pitches over toward. */
    heading: number;

    /** Seconds after ignition the pitch-over begins. */
    pitchTime: number;

    /**
     * The pitch-over's kick from vertical, degrees, above 0 and under 90.
     *
     * @exclusiveMinimum 0
     * @exclusiveMaximum 90
     */
    pitch: number;
  }

  /** A planned ascent. */
  export interface IAscentPlan extends IAutoMovieEngineMotionPlan {
    /** Each stage's burnout film second. */
    burnouts: readonly number[];

    /** Each stage's separation film second. The final stage separates at cutoff. */
    separations: readonly number[];

    /** Attached mass in kilograms, with the dropped mass removed at separation. */
    mass: (t: number) => number;

    /** Thrust in newtons on each burn's start-inclusive, end-exclusive interval. */
    thrust: (t: number) => number;
  }

  /** A powered landing. */
  export interface ILanding {
    /** The craft at the burn's start, world metres and metres per second. */
    from: IState;

    /** The burn's film second. */
    start: number;

    /** The touchdown point, world metres. */
    pad: IAutoMovieVector3;

    /** The touchdown's film second, after `start`. */
    touchdown: number;

    /** The descent speed at touchdown, metres per second, not negative. */
    sink: number;

    /** The least thrust acceleration, metres per second squared. */
    minimum: number;

    /** The greatest thrust acceleration, metres per second squared. */
    maximum: number;

    /**
     * The greatest tilt from vertical, degrees, above 0 and under 90.
     *
     * @exclusiveMinimum 0
     * @exclusiveMaximum 90
     */
    tilt: number;

    /**
     * Gravity, metres per second squared, positive.
     *
     * @exclusiveMinimum 0
     */
    gravity: number;
  }

  /** A planned landing. */
  export interface ILandingPlan extends IAutoMovieEngineMotionPlan {
    /** The thrust acceleration at a film second, metres per second squared. */
    thrust: (t: number) => IAutoMovieVector3;
  }

  /** A docking approach in the target's local frame. */
  export interface IDocking {
    /** The circular target orbit's angular rate, radians per second. */
    rate: number;

    /** The chaser before departure in the target's frame. +Y is radial and +Z is prograde. */
    from: IState;

    /** The docking port in the target's frame, metres. */
    port: IAutoMovieVector3;

    /** The port's outward direction in the target's frame, unit. */
    axis: IAutoMovieVector3;

    /**
     * Metres from the port the straight approach begins, positive.
     *
     * @exclusiveMinimum 0
     */
    corridor: number;

    /**
     * The closing speed at contact, metres per second, positive.
     *
     * @exclusiveMinimum 0
     */
    contact: number;

    /** The film second it starts. */
    start: number;

    /** The film second it reaches the corridor. */
    corridorTime: number;

    /** The film second of contact. */
    end: number;

    /** The chaser's attitude at the start; docked attitude when absent. */
    attitude?: IAutoMovieQuaternion;
  }

  /** Why a motion is refused. */
  export type RefusalKind =
    | "eccentricity"
    | "semiMajor"
    | "parabolic"
    | "mass"
    | "thrust"
    | "tilt"
    | "ground"
    | "precision"
    | "time"
    | "corridor";

  /**
   * Prepares an orbit in closed form through Kepler's equation.
   *
   * The mean anomaly grows at `n = sqrt(mu / |a|^3)` from the epoch's; an
   * ellipse's eccentric anomaly follows by Markley's non-iterative solver and
   * a hyperbola's by Newton's method on `e sinh F − F`. It claims the craft's
   * point, +Z along its velocity and +Y along its angular momentum, and
   * instants `periapsis1` and `apoapsis1`, the first of each from the epoch;
   * a hyperbola has no apoapsis, and a periapsis only while it approaches.
   * Reads before the epoch hold the epoch's point at rest.
   *
   * Follows poliastro 21fd771, MIT: `src/poliastro/core/elements.py`
   * (`coe2rv`), `src/poliastro/core/angles.py` and
   * `src/poliastro/core/propagation/markley.py`, after Markley 1995,
   * "Kepler equation solver", Celest. Mech. Dyn. Astr. 63:101.
   *
   * @param orbit The elements, epoch and central body.
   * @returns The orbit, or a refusal: `eccentricity` (axis
   *   `elements.eccentricity`) negative or 1: use one in `feasible`, or a
   *   hyperbola's `anomaly` (axis `elements.anomaly`) on or past its
   *   asymptotes: use one in `feasible`; `semiMajor` (axis
   *   `elements.semiMajor`) of the wrong sign: positive below an eccentricity
   *   of 1, negative above.
   */
  export function prepare(
    orbit: IOrbit,
  ): IAutoMovieResult<IOrbitPlan, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(prepareKeplerOrbit(orbit));
  }

  /**
   * Prepares the orbit a position and velocity give.
   *
   * Use it after a burn: take the state from the first orbit, add the burn, and
   * prepare the orbit this returns. A circular orbit (eccentricity under 1e-8)
   * puts its periapsis at the node and an equatorial one (inclination within
   * 1e-8 radians of 0 or π) its node on +Z. Angles follow the direction of travel.
   *
   * Follows poliastro 21fd771, `src/poliastro/core/elements.py`, `rv2coe`, MIT.
   *
   * @param mu The gravitational parameter, cubic metres per second squared.
   * @returns The reader of a position and velocity: the elements, or a refusal:
   *   `parabolic` (axis `velocity`) for an eccentricity within 1e-8 of 1, an
   *   exact escape: change the speed.
   */
  export function prepareElements(
    mu: number,
  ): (
    state: IState,
  ) =>
    IAutoMovieResult<IElements, IAutoMovieEngineKernelError<RefusalKind>, null> {
    const read: ReturnType<typeof prepareReadOrbitalElements> =
      prepareReadOrbitalElements(mu);
    return (state: IState): IAutoMovieResult<IElements, IAutoMovieEngineKernelError<RefusalKind>, null> =>
      admitKernelResult(read(state));
  }

  /**
   * Prepare a staged launch and gravity turn over a level pad.
   *
   * The craft climbs vertically, pitches at one degree per second from
   * `start + pitchTime`, and follows its flight direction when it overtakes
   * the commanded angle. Local +Y follows the thrust axis. Gravity is uniform
   * and drag is zero. At a stage boundary the position and velocity carry
   * through, with the next interval's mass and thrust. The exact final cutoff
   * retains the outgoing velocity for a following course.
   *
   * The plan reports `ignition`, `pitch`, and one-based `burnout<k>` and
   * `separation<k>` cues in increasing film time. Samples outside the plan
   * hold its nearest pose at rest.
   *
   * @param props The pad, stages, payload and pitch-over.
   * @returns The prepared ascent, or a refusal naming its mass, thrust,
   *   pitch, time, ground clearance or arithmetic limit.
   */
  export function ascend(
    props: IAscent,
  ): IAutoMovieResult<IAscentPlan, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(prepareOrbitAscent(props));
  }

  /**
   * Plans a powered landing onto a pad.
   *
   * The quadratic thrust reaches `pad` with vertical speed `-sink` and zero
   * net acceleration at `touchdown`. The frame keeps +Y along thrust and +Z
   * as close as possible to world +Z. Thrust reads zero outside the burn.
   * The craft must stay above pad height from ignition until touchdown.
   *
   * Follows Klumpp 1974, "Apollo lunar descent guidance", NASA NTRS 19740044219.
   * Klumpp R-695, equations (8)–(11), derives the quartic position law.
   *
   * @param props The burn, the pad and the limits.
   * @returns The landing with `ignition` and `touchdown` instants. `time`
   *   refuses a touchdown at or before ignition. `ground` reports the lowest
   *   clearance in metres when the path reaches or crosses pad height early.
   *   `precision` refuses burn coefficients or bounds that overflow binary64.
   *   `thrust` and `tilt` refuse a burn outside the supplied limits.
   */
  export function land(
    props: ILanding,
  ): IAutoMovieResult<ILandingPlan, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(orbitLand(props));
  }

  /**
   * Plans an approach to a docking port and a straight run along its axis.
   *
   * A departure impulse targets the corridor entry. A second impulse cancels
   * relative velocity there. A monotone cubic then closes along the port axis
   * with +Z facing the port. Carry the result on the target's circular orbit.
   * The caller checks clearance from the target and other geometry during the
   * coast to the corridor. This plan constrains the straight approach.
   *
   * Uses the Clohessy–Wiltshire transition and impulsive targeting from NASA
   * NTRS 20080012645, section 3, equations (1)–(2). +X points along orbital
   * angular momentum.
   *
   * @param props The chaser, the port, the corridor and the seconds.
   * @returns The approach with `corridor` and `contact` instants. `time`
   *   refuses non-increasing times or a singular departure solve. `corridor`
   *   refuses a nonpositive length, zero axis or a contact speed outside
   *   `(0, 3 * corridor / (end - corridorTime)]`.
   */
  export function dock(
    props: IDocking,
  ): IAutoMovieResult<IAutoMovieEngineMotionPlan, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(orbitDock(props));
  }
}
