import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionContactFreedom } from "./IAutoMovieMotionContactFreedom";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type {
  IAutoMovieMotionHumanFootPivotOffset,
} from "./IAutoMovieMotionHumanFootPivotOffset";
import type {
  IAutoMovieMotionHumanFootPivotSocket,
} from "./IAutoMovieMotionHumanFootPivotSocket";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";

/**
 * A foot on the floor as a rigid rocker: where its ankle and its sole points are
 * when it pivots about its heel or its ball by a pitch, at a heading.
 *
 * Gait analysis describes stance as three rockers (Perry and Burnfield, Gait
 * Analysis, 2nd ed.): the heel rocker, where the foot rolls down about the heel after
 * initial contact; the ankle rocker, foot flat while the tibia advances; and the
 * forefoot rocker, where the heel rises and the foot turns about the metatarsal heads
 * until toe-off. Each is a rotation of the rigid foot about a floor point, so the
 * contact point stays fixed while the ankle moves, which is what keeps a planted foot
 * from sliding.
 *
 * The foot's geometry is read from the body's own sockets: the heel and ball points
 * relative to the ankle joint at rest, and `mtp`, the toes' joint, the
 * metatarsophalangeal axis the forefoot rocker turns about with the toes flat (Perry
 * and Burnfield), above the ball's floor point. A socket riding the toes bone (the toe
 * tip, when the profile jointed the toes) bends at the ball by the toes' flexion:
 * through the forefoot rocker the toes extend at the metatarsophalangeal joints and
 * stay flat on the floor while the heel rises (Perry and Burnfield), so a walk extends
 * them by the rocker's angle. `pitch` is in degrees about the foot's lateral axis,
 * positive lifting the toes; `toes` is the toes' flexion from the foot in degrees,
 * positive lifting them; `heading` is the foot's yaw about +Y in degrees (0 faces +Z).
 */
export namespace IAutoMovieMotionHumanFoot {
  /** One step in an entry-relative floor pattern. */
  export type IPatternStep = readonly [lead: boolean, lateral: number, forward: number];

  /** A footprint pattern repeated through supplied footfall windows. */
  export interface IPattern<Instant extends string> {
    /**
     * The lead side. A positive lateral offset steps away from that side,
     * toward the other foot.
     */
    lead: AutoMovieHumanSide;

    /** The nonempty pattern in shoulder widths, relative to each entry foot. */
    pattern: readonly [IPatternStep, ...IPatternStep[]];

    /** The successive departure and arrival cues. */
    windows: readonly IPatternWindow<Instant>[];

    /** The swing lift as a share of stature. */
    clearance: number;
  }

  /** One footprint's departure and arrival cues on the action clock. */
  export interface IPatternWindow<Instant extends string> {
    /** The cue where the foot leaves the footprint. */
    leave: Instant;

    /** The cue where the foot arrives on the footprint. */
    time: Instant;
  }

  /**
   * A foot planted on a surface frame over a window, bearing on a point.
   *
   * @template Instant The instants the phases name.
   */
  export interface IPlant<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The foot. */
    side: AutoMovieHumanSide;
    /** The surface frame it plants on, +Y its outward normal. */
    target: IAutoMovieMotionFrameTarget;
    /** The point that bears; the sole when absent. */
    point?: "ball" | "heel" | "sole" | "toe";
    /**
     * What the planted foot may move freely (a slab with a heel-down bias on a
     * stirrup, a cylinder about a pedal's spindle); fixed when absent.
     */
    freedom?: IAutoMovieMotionContactFreedom;
    /** `live` follows a moving surface (a pedal, a stirrup, a deck); `frozen` when absent. */
    track?: "frozen" | "live";
    /** The instant the plant opens. */
    start: Instant;
    /** The instant it releases. */
    end: Instant;
  }

  /** Preserve an existing floor plant from the action's start until release. */
  export interface IKeep<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The action's phases, including its `start` instant. */
    phases: IAutoMovieMotionHumanPhases<Instant | "start">;
    /** The foot whose displayed ankle and rotation stay fixed in world space. */
    side: AutoMovieHumanSide;
    /** The instant after `start` when the foot leaves the floor. */
    end: Instant;
  }

  /**
   * A heel lifted about the ball with the ball fixed (the forefoot rocker), or a toe
   * lifted about the heel.
   *
   * @template Instant The instants the phases name.
   */
  export interface IRock<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The foot. */
    side: AutoMovieHumanSide;
    /** The point held fixed while the foot rocks about it. */
    point: "ball" | "heel";
    /** The rock at its peak, degrees, positive raising the free end. */
    angle: number;
    /** The instant the rock starts. */
    start: Instant;
    /**
     * The instant the rock reaches `angle` (a rise onto the toes arriving with a
     * reach); the window's middle second when absent.
     */
    peak?: Instant;
    /**
     * The last instant the rock holds `angle` before coming down; `peak` (no hold)
     * when absent.
     */
    holdEnd?: Instant;
    /** The instant the foot is back flat. */
    end: Instant;
  }

  /**
   * A planted foot turned about the vertical through its ball or heel (a punch's
   * pivot, a round kick's support foot, a turn on the spot).
   *
   * @template Instant The instants the phases name.
   */
  export interface IPivot<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The foot. */
    side: AutoMovieHumanSide;
    /** The point it turns about. */
    point: "ball" | "heel";
    /** The turn about +Y, degrees, mirrored by side. */
    yaw: number;
    /** The instant the turn starts. */
    start: Instant;
    /** The instant it is complete. */
    end: Instant;
    /**
     * The heel's rise over the ball while the foot turns, degrees, reached with
     * the turn at `end`; none when absent. Only for `point: "ball"`.
     */
    heel?: number;
    /**
     * The instant the turn and the heel's rise are undone, returning the foot
     * to its entry attitude on the same socket; the turn holds to the act's
     * end when absent.
     */
    back?: Instant;
  }

  /** A foot's world placement. */
  export interface IPlacement {
    /** The ankle joint, world metres. */
    ankle: IAutoMovieVector3;

    /** The foot's world rotation from its rest. */
    rotation: IAutoMovieQuaternion;
  }

  /** A sole socket that bears on the floor. */
  export type Socket = "heel" | "ball" | "toe";

  /**
   * The foot point that stays fixed on the floor while the foot pivots: a named body
   * point or an explicit ankle-local offset.
   */
  export type IPivotPoint = IAutoMovieMotionHumanFootPivotSocket | IAutoMovieMotionHumanFootPivotOffset;

  /** A sole socket's place on a displayed foot. */
  export interface ISocket {
    /** Which socket. */
    socket: IAutoMovieMotionHumanFoot.Socket;

    /** Where it is, world metres. */
    point: IAutoMovieVector3;
  }

  /**
   * Where the ankle goes, and how far the toes extend, when a planted foot reaches a
   * rotation other than the one asked for: the foot turns about its contact, which
   * stays where the goal put it, and the toes take back the pitch the foot lost, so
   * they stay on the floor. When the shank leans past the ankle's dorsal range, this is
   * the heel-off of the terminal stance rocker (Perry and Burnfield): the heel rises
   * about the ball and the toes dorsiflex at the metatarsophalangeal joints. The ankle
   * point and the toes' added flexion, degrees, positive lifting them.
   */
  export interface IHeelOffResult {
    /**
     * Ankle position in world metres after lifting the heel about the toe support.
     */
    ankle: IAutoMovieVector3;
    /**
     * ADDED toe-joint flexion in clinical degrees, positive lifting the toes; added to
     * existing flexion to keep the sole contact.
     */
    toes: number;
  }
  /**
   * A point of a foot's sole: the `heel`, the `ball`, the `toe`, the middle of heel and
   * ball (`sole`), or the toes' joint (`mtp`), the forefoot rocker's axis.
   */
  export type Point = "heel" | "ball" | "toe" | "sole" | "mtp";

  /** `bounce`'s inputs. */
  export interface IBounce<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The bouncing starts. */
    start: Instant;

    /** The bouncing stops. */
    end: Instant;

    /** The foot. */
    side: AutoMovieHumanSide;

    /**
     * Bounces per second, positive.
     *
     * @exclusiveMinimum 0
     */
    rate: number;

    /**
     * Metres the heel rises, positive.
     *
     * @exclusiveMinimum 0
     */
    lift: number;
  }

  /** Heel bounces counted over the entire window at an authored rocker angle. */
  export interface IBounceByCount<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends Pick<IBounce<Instant>, "phases" | "start" | "end" | "side"> {
    /**
     * The positive whole number of beats.
     *
     * @exclusiveMinimum 0
     * @multipleOf 1
     */
    count: number;

    /** Peak heel rocker in positive degrees about the ball of the foot. */
    angle: number;
  }

  /** `slide`'s inputs. */
  export interface ISlide<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The foot. */
    side: AutoMovieHumanSide;

    /** The slide starts. */
    start: Instant;

    /** The foot stops. */
    end: Instant;

    /** The travel, metres, in the root's frame at `from`. */
    along: IAutoMovieVector3;

    /** The sole part that bears; `sole` when absent. */
    part?: "sole" | "ball" | "heel";
  }

  /**
   * Which foot and posture `sockets` reads.
   */
  export interface ISocketsProps {
    /** The foot. */
    side: AutoMovieHumanSide;

    /** The posture to read; the action's entry pose when absent. */
    posture?: IAutoMovieMotionHumanPosture;
  }

  /**
   * Which sole point `point` reads, on which placed foot.
   */
  export interface IPointProps {
    /** The foot. */
    side: AutoMovieHumanSide;

    /** The sole point. */
    point: Point;

    /** The foot's placement: its ankle and its world rotation from rest. */
    foot: IPlacement;

    /** The toes' flexion, degrees, positive lifting them; 0 when absent. */
    toes?: number;
  }

  /**
   * A foot placed about a sole point.
   */
  export interface IPlacementProps {
    /** The foot. */
    side: AutoMovieHumanSide;

    /** The sole point kept on `at`, or an ankle-local offset. */
    pivot: IPivotPoint;

    /** Where the pivot lies, world metres. */
    at: IAutoMovieVector3;

    /** The foot's heading, degrees about +Y. */
    heading: number;

    /** The foot's pitch, degrees, positive toes up. */
    pitch: number;

    /** The toes' flexion, degrees, positive lifting them; 0 when absent. */
    toes?: number;

    /**
     * The roll about the foot's forward axis, degrees, positive lifting its outer
     * border; 0 when absent.
     */
    roll?: number;
  }

  /**
   * A foot's heading, pitch and roll, degrees.
   */
  export interface IAttitude {
    /** Degrees about +Y; 0 faces world +Z. */
    heading: number;

    /** Degrees, positive toes up. */
    pitch: number;

    /** Degrees about the forward axis, positive lifting the outer border. */
    roll: number;
  }

  /**
   * A pedal pressed and let up by one foot.
   *
   * @template Instant The instants the phases name.
   */
  export interface IPedal<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The foot. */
    side: AutoMovieHumanSide;

    /** A named pedal site on a fixed prop, sized in its local XZ plane. */
    target: IAutoMovieMotionFrameTarget;

    /** The pedal's own travel, or the independent hinge or slider it rides. */
    articulation: string;

    /** Ordered presses with gaps between them and room at both action ends. */
    presses: readonly IPedalPress[];

    /** The pivot held fixed in world space throughout the strokes, heel when absent. */
    pivot?: "heel" | "ankle";

    /** The transfer from the entry plant and back. The ball starts on the plate when absent. */
    staging?: IPedalStaging;
  }

  /** One press of a pedal. */
  export interface IPedalPress {
    /** Ramp start in action seconds. Defaults to the previous `released`, the gap midpoint, or zero. */
    attack?: number;

    /** The action second at which the pedal reaches the requested travel. */
    start: number;

    /** The action second at which release begins, at or after `start`. */
    end: number;

    /** Ramp end in action seconds. Defaults to the next `attack`, the gap midpoint, or the action end. */
    released?: number;

    /**
     * The share of the pedal's travel, 0 to 1; 1 when absent.
     *
     * @minimum 0
     * @maximum 1
     */
    share?: number;
  }

  /** A raised transfer from a fixed ground support to the released plate and back. */
  export interface IPedalStaging {
    /** The foot leaves its entry plant at this action second, before the first attack. */
    start: number;

    /** The foot returns to its entry plant at this action second, after the last released key. */
    end: number;

    /**
     * Metres above the midpoint between the entry and released ankle positions, positive.
     *
     * @exclusiveMinimum 0
     */
    clearance: number;

    /** The released foot placement. By default, stage its heel on the floor by the level plate. */
    at?: IPlacement;
  }
}
