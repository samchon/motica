import type {
  IAutoMovieMotionProp,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { SIEGE_BANDS } from "../internal/siege-geometry/SIEGE_BANDS";
import { SIEGE_ENGINE_KINDS } from "../internal/stage-mechanisms/SIEGE_ENGINE_KINDS";
import { SIEGE_ENGINE_UNITS } from "../internal/stage-mechanisms/SIEGE_ENGINE_UNITS";
import { createSiegeEngineArchetype } from "../internal/stage-mechanisms/createSiegeEngineArchetype";
import { launchSiegeEngineArchetype } from "../internal/stage-mechanisms/launchSiegeEngineArchetype";
import { swingSiegeEngineArchetype } from "../internal/stage-mechanisms/swingSiegeEngineArchetype";

/** Public operations for Auto Movie Archetype Siege Engine. */
export namespace AutoMovieArchetypeSiegeEngine {
  /**
   * A siege engine that throws a stone: a counterweight trebuchet, its arm
   * swung up by a box hanging from its short end, or a mangonel, a traction
   * trebuchet whose short end the crew hauls down, its pull taken as the weight
   * that would pull as hard.
   *
   * The engine stands on its base at the origin, its arm across its posts'
   * crossshaft, the long end toward `+Z` and level at rest. `arm` is the
   * throwing arm's hinge, a positive travel raising the long end; it is cocked
   * by its reverse, the long end down. The unsourced arm/cradle section is
   * designed together to clear model floor zero over every declared angle;
   * fixed base/control stock stays separate. A trebuchet's `counterweight`
   * hangs from the short end on a hinge that turns against the arm, so it stays
   * plumb. `pouch` is the inner floor of the real-section arm-tip cradle,
   * joined to the arm by two folded sling spans, with no independent sling
   * swing. `pin` is the real release rod, its cocked-tip drawbar and fixed
   * guide/trestle. `winch` is the cross-post windlass with its radial crank and
   * axial grip, turning by its ratio as the arm is wound. `frame` is the base
   * the crew stands on. `launch` uses the same source launch law and the
   * current pouch origin. Solid composite mass distribution under the drawn
   * total is separate from that law's provisional armMass/counterweight
   * controls.
   *
   * @param params The kind and any dimension the author fixes.
   * @param seed The seed that draws every dimension left free inside its band;
   *   absent, the middle of each band.
   * @returns The admitted model or independent authored input findings.
   * @throws {RangeError} If no positive representable moving section or fitting
   *   clears its complete declared angular floor domain.
   */
  export function create(
    params: AutoMovieArchetypeSiegeEngine.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSiegeEngine.Affordance,
    AutoMovieArchetypeSiegeEngine.Dimension
  > {
    return createSiegeEngineArchetype(params, seed);
  }

  /**
   * The kinds:
   *
   * - `trebuchet`: a counterweight trebuchet.
   * - `mangonel`: a mangonel, a traction trebuchet pulled by a crew.
   */
  export type Kind = "trebuchet" | "mangonel";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = SIEGE_ENGINE_KINDS;

  /**
   * The affordance ids:
   *
   * - `arm`: the throwing arm's hinge on its axle, a positive travel raising the
   *   long end, its reverse cocking it down.
   * - `counterweight`: a trebuchet's hanging box on its pin at the short end,
   *   turning against the arm so it hangs plumb.
   * - `pouch`: where the stone sits at the long end, facing up; it rides the arm.
   * - `pin`: the release pin the crew pulls.
   * - `winch`: the windlass at the posts' foot, turning by its ratio as the arm
   *   is wound down.
   * - `frame`: the base the crew stands on.
   */
  export type Affordance =
    | "arm"
    | "counterweight"
    | "pouch"
    | "pin"
    | "winch"
    | "frame";

  /**
   * The dimensions, metres unless stated:
   *
   * - `armLength`: the arm's long end from the axle; `shortArm`: its short end.
   * - `armMass`, `counterweight`, `projectile`: the beam's, the hanging box's
   *   (or, for a mangonel, the weight that pulls as hard as its crew) and the
   *   stone's, kilograms.
   * - `axleHeight`: the axle above the ground; `frameWidth`: between the posts.
   * - `cocked`: how far the long end is drawn down from level, degrees; `reach`:
   *   how far it rises past level, derived: through its rest, straight up, and
   *   as far again; `release`: the arm's travel at which the stone leaves,
   *   degrees.
   * - `winchRadius`: the windlass's handles' radius; `winchRatio`: its turns per
   *   turn of the arm.
   * - `mass`: the whole engine, kilograms.
   */
  export type Dimension =
    | "armLength"
    | "shortArm"
    | "armMass"
    | "counterweight"
    | "projectile"
    | "axleHeight"
    | "frameWidth"
    | "cocked"
    | "reach"
    | "release"
    | "winchRadius"
    | "winchRatio"
    | "mass";

  /** Each dimension's unit. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SIEGE_ENGINE_UNITS;

  /**
   * The parameters: the kind, and any dimension fixed to a value inside its
   * band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which engine. */
    kind: Kind;

    /** The model's id, unique in a scene; `siegeEngine` when absent. */
    id?: string;
  }

  /** The band of each dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = SIEGE_BANDS;

  /**
   * The arm's swing from a pin pulled at a second, as the track a prop law
   * plays (`AutoMovieMotionProp.articulate`): the arm, released at rest from
   * its cocked travel, swings under gravity as the exact pendulum
   * `SiegeArm.pendulum` gives it, and the track's launch is the `release`
   * travel, where the prop law publishes `launch:arm`.
   *
   * @param engine A siege engine.
   * @param start The film second the pin is pulled.
   * @returns The arm's track.
   */
  export function swing(
    engine: AutoMovieArchetype<Affordance, Dimension>,
    start: number,
  ): IAutoMovieMotionProp.ITrack<Affordance> {
    return swingSiegeEngineArchetype(engine, start);
  }

  /** Where and how fast the stone leaves the pouch. */
  export interface ILaunch {
    /** The pouch's place in the engine's space when the stone leaves. */
    origin: IAutoMovieVector3;

    /**
     * The beam tip's tangential velocity, metres per second, square to the arm
     * in its swing plane: an approximation that uses `armLength` and omits the
     * socket's section-radius offset and independent sling motion.
     */
    velocity: IAutoMovieVector3;
  }

  /**
   * The stone's launch at the arm's release travel, turning at a rate: the
   * section-sized pouch socket at that travel, and the long end's tangential
   * velocity. The reduced velocity law's armMass/counterweight controls are not
   * a calibration of the coarse composite's solid allocation.
   *
   * @param engine A siege engine.
   * @param rate The arm's rate at release, degrees per second, such as the
   *   played swing's at its `launch:arm` instant.
   * @returns The launch.
   */
  export function launch(
    engine: AutoMovieArchetype<Affordance, Dimension>,
    rate: number,
  ): ILaunch {
    return launchSiegeEngineArchetype(engine, rate);
  }
}
