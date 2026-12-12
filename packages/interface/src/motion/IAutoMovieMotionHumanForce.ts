import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanoidRegion } from "../skeleton/AutoMovieHumanoidRegion";
import type { IAutoMovieHumanForceSite } from "./IAutoMovieHumanForceSite";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionHumanForceImpulseInput } from "./IAutoMovieMotionHumanForceImpulseInput";
import type { IAutoMovieMotionHumanForceSustainedInput } from "./IAutoMovieMotionHumanForceSustainedInput";
import type { IAutoMovieMotionHumanImpulse } from "./IAutoMovieMotionHumanImpulse";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanSustainedForce } from "./IAutoMovieMotionHumanSustainedForce";

/**
 * A force input acting on a performer: an instantaneous impulse or a sustained
 * force over film time. The discriminated records preserve their different
 * physical units and clocks.
 */
export type IAutoMovieMotionHumanForce =
  | IAutoMovieMotionHumanImpulse
  | IAutoMovieMotionHumanSustainedForce;

/**
 * Operation-local contracts supporting IAutoMovieMotionHumanForce, and the
 * props of AutoMovieMotionHumanForce, the force exchanged through grips: the
 * pull that draws a partner off balance (kuzushi), the counter-lean that
 * resists it, and a throw's rotation about the thrower's fulcrum.
 */
export namespace IAutoMovieMotionHumanForce {
  /**
   * A force as authored, whose site and sustained value may still use their
   * untagged forms; preparation tags both.
   */
  export type IInput =
    | IAutoMovieMotionHumanForceImpulseInput
    | IAutoMovieMotionHumanForceSustainedInput;

  /** The receiver of a hit: its mass and its velocity at the struck point. */
  export interface IReceiver {
    /** Kilograms. */
    mass: number;

    /** World metres per second at the struck point. */
    velocity: IAutoMovieVector3;
  }

  /**
   * A pull through grips, exerted by the acting performer on a partner
   * (`AutoMovieMotionHumanForce.pull`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IPull<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The pulled partner; another performer than the acting one. */
    subject: string;

    /** The grip sites on the partner; the pull is spread equally over them. */
    sites: readonly IAutoMovieHumanForceSite.Input[];

    /**
     * Where the pull's reaction acts on the puller: the gripping hand, or the
     * point between both hands.
     */
    at: IAutoMovieMotionFrameTarget;

    /** The horizontal pull direction on the partner, unit, world. */
    direction: IAutoMovieVector3;

    /**
     * Newtons in all, positive.
     *
     * @exclusiveMinimum 0
     */
    force: number;

    /** The instant the pull starts. */
    start: Instant;

    /** The instant it ends; after `from`. */
    end: Instant;
  }

  /**
   * The pull that breaks a partner's base at a declared instant (kuzushi;
   * `AutoMovieMotionHumanForce.unbalance`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IUnbalance<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The pulled partner; another performer than the acting one. */
    subject: string;

    /** The grip sites on the partner; the pull is spread equally over them. */
    sites: readonly IAutoMovieHumanForceSite.Input[];

    /** Where the pull's reaction acts on the puller. */
    at: IAutoMovieMotionFrameTarget;

    /** The horizontal pull direction on the partner, unit, world. */
    direction: IAutoMovieVector3;

    /** The instant the pull starts. */
    start: Instant;

    /** The instant the partner's base breaks, and the pull ends; after `from`. */
    end: Instant;
  }

  /**
   * How a pulled body answers the pull: it resists by a counter-lean, or is
   * drawn along the pull until its base breaks.
   */
  export type Outcome = "resist" | "drawn";

  /**
   * A throw's entry (tsukuri, `AutoMovieMotionHumanForce.enter`): the thrower
   * brings its fulcrum region under the partner's region the throw turns
   * over.
   *
   * @template Instant The instants the phases name.
   */
  export interface IEnter<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The partner the throw turns. */
    partner: string;

    /** The thrower's own region the partner turns over, such as `rightHip`. */
    fulcrum: AutoMovieHumanoidRegion;

    /** The partner's region that lies on the fulcrum, such as `abdomen`. */
    on: AutoMovieHumanoidRegion;

    /** The instant the entry starts. */
    start: Instant;

    /** The instant the fulcrum stands under the partner; after `from`. */
    end: Instant;
  }

  /**
   * A pulled body's answer to the sustained forces on it
   * (`AutoMovieMotionHumanForce.respond`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IRespond<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /**
     * The instant the answer begins: the pull is the sustained forces open
     * then, or the first to open after it, answered from its onset.
     */
    start: Instant;

    /** The instant the answer ends; after `from`. */
    end: Instant;

    /**
     * The outcome the author states, checked against the forces; decided by
     * them when absent: resisted while the counter-lean's shift stays inside
     * the base, else drawn.
     */
    outcome?: Outcome;
  }

  /**
   * What `AutoMovieMotionHumanForce.response` reads: the answer's start and,
   * for a throw, the thrower and its fulcrum.
   */
  export interface IResponseProps {
    /** Seconds since the action's start the answer begins. */
    start: number;

    /** The outcome stated; decided by the forces when absent. */
    outcome?: Outcome;

    /** The throw, when the drawn body is turned over a fulcrum. */
    pivot?: IFulcrum;
  }

  /**
   * A pulled body's answer read before it is planned, seconds since the
   * answer's start, so a law sizes its phases on it.
   */
  export interface IResponse {
    /** The outcome. */
    outcome: Outcome;

    /**
     * When the pull opens: 0 when it is open at the start, later when it opens
     * within the action.
     */
    start: number;

    /** When the pull ends: the first of its forces to end. */
    ends: number;

    /** When a resisted body's counter-lean is full: one pendulum time `1 / ω` past the onset. */
    braced: number;

    /** When a drawn body's base breaks; `Infinity` for a resisted one. */
    broken: number;

    /**
     * For a throw, when the body leaves the fulcrum, its centre level with it;
     * absent without a throw.
     */
    release?: number;

    /**
     * For a throw, when the body's lowest point reaches the floor; absent
     * without a throw.
     */
    land?: number;
  }

  /** A thrower's fulcrum: the region of the thrower's body a drawn body turns over. */
  export interface IFulcrum {
    /** The thrower. */
    by: string;

    /** The thrower's region the body turns over, such as `rightHip`. */
    fulcrum: AutoMovieHumanoidRegion;

    /** The region of the thrown body that bears on it; `abdomen` when absent. */
    on?: AutoMovieHumanoidRegion;
  }

  /**
   * A drawn body turned over a thrower's fulcrum and thrown
   * (`AutoMovieMotionHumanForce.pivot`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IPivot<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IFulcrum {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The instant the answer began, `respond`'s `from`. */
    start: Instant;
  }

  /**
   * A partner as an inverted pendulum under a constant horizontal pull from
   * rest.
   */
  export interface IPendulumProps {
    /**
     * Kilograms, positive.
     *
     * @exclusiveMinimum 0
     */
    mass: number;

    /**
     * The pendulum's eigenfrequency `sqrt(g / l)`, 1/s, positive.
     *
     * @exclusiveMinimum 0
     */
    frequency: number;

    /** The pull, newtons, horizontal; zero leaves the centre at rest. */
    force: number;
  }

  /**
   * The centre's travel along a constant pull at one second
   * (`AutoMovieMotionHumanForce.drawn`).
   */
  export interface IDrawnProps extends IPendulumProps {
    /** Seconds since the pull started; negative reads the rest state. */
    time: number;
  }

  /**
   * The centre's state along a constant pull: its offset, its speed and its
   * extrapolated offset.
   */
  export interface IDrawnResult {
    /** Horizontal centre displacement along the pull, metres. */
    offset: number;

    /** Horizontal centre velocity along the pull, metres per second. */
    speed: number;

    /**
     * The extrapolated centre `offset + speed / frequency` (Hof, Gazendam and
     * Sinke 2005), metres along the pull.
     */
    extrapolated: number;
  }

  /**
   * The constant horizontal pull that breaks a base at a declared instant
   * (`AutoMovieMotionHumanForce.breaking`).
   */
  export interface IBreakingProps {
    /**
     * Kilograms, positive.
     *
     * @exclusiveMinimum 0
     */
    mass: number;

    /**
     * The pendulum's eigenfrequency, 1/s, positive.
     *
     * @exclusiveMinimum 0
     */
    frequency: number;

    /**
     * The base's extent along the pull, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    edge: number;

    /**
     * Seconds from the pull's start to the broken base, positive.
     *
     * @exclusiveMinimum 0
     */
    duration: number;
  }

  /**
   * When a constant pull breaks a base, the inverse of `breaking`
   * (`AutoMovieMotionHumanForce.broken`).
   */
  export interface IBrokenProps {
    /**
     * Kilograms, positive.
     *
     * @exclusiveMinimum 0
     */
    mass: number;

    /**
     * The pendulum's eigenfrequency, 1/s, positive.
     *
     * @exclusiveMinimum 0
     */
    frequency: number;

    /** The base's extent along the pull, metres. */
    edge: number;

    /** Newtons; a pull of zero or less never breaks the base. */
    force: number;
  }

  /**
   * How far a resisting partner's centre of pressure moves toward a pull
   * (`AutoMovieMotionHumanForce.resisted`).
   */
  export interface IResistedProps {
    /**
     * Kilograms, positive.
     *
     * @exclusiveMinimum 0
     */
    mass: number;

    /** Newtons, horizontal. */
    force: number;

    /** The grip's height above the floor, metres. */
    height: number;

    /** The base's extent from the centre along the pull, metres. */
    edge: number;

    /** Gravitational acceleration, m/s²; standard gravity when absent. */
    gravity?: number;
  }

  /** The pushes summed into one impulse (`impulse`). */
  export interface IImpulseProps {
    /** The pushed performer; the acting performer when absent. */
    subject?: string;

    /**
     * The pushes; the ones the performance gives that performer
     * (`IAutoMovieMotionHumanActionContext.forces`) when absent.
     */
    pushes?: readonly IInput[];

    /** The window opens, seconds since the action's start. */
    start: number;

    /** The window closes, after `from`. */
    end: number;
  }

  /** The impulse whose direction is read (`direction`). */
  export interface IDirectionProps {
    /** The impulse, world newton seconds. */
    impulse: IAutoMovieVector3;

    /** The second the heading is read, since the action's start; 0 when absent. */
    time?: number;
  }
}
