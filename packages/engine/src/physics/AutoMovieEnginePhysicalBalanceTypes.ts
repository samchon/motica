import type {
  IAutoMovieCollectPhysicalSupports,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalRecoveryPolicy,
  IAutoMoviePhysicalRecoveryState,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalSupportPatch,
  IAutoMovieRigidTransform,
  IAutoMovieSamplePhysicalTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import type {
  AutoMovieEnginePhysicalPlanarPolygon,
} from "./AutoMovieEnginePhysicalPlanarPolygon";
import type { AutoMovieEnginePhysicalStanceSeat } from "./AutoMovieEnginePhysicalStanceSeat";
import type { AutoMovieEngineXpbdBody } from "./AutoMovieEngineXpbdBody";

/** Type contracts for the engine-owned physical balance operations. */
export namespace AutoMovieEnginePhysicalBalanceTypes {
  /** Read one carrier bone's world pose in metres, if it has one. */
  export type PoseLookup = (
    bone: string,
  ) => IAutoMovieRigidTransform | undefined;

  /**
   * The carrier poses a support footprint reads.
   *
   * A lookup callback, native segment bodies, or fixed world transforms by
   * bone.
   */
  export type PoseSource =
    | AutoMovieEnginePhysicalBalanceTypes.PoseLookup
    | readonly AutoMovieEngineXpbdBody[]
    | Readonly<Record<string, IAutoMovieRigidTransform>>;

  /** Inputs and readings for the balance sensing phase. */
  /** One supporting limb of the policy's pattern. */
  export type ILimb =
    IAutoMoviePhysicalRecoveryPolicy["pattern"]["limbs"][number];

  /** What the readings are taken from. */
  export interface ISenseInput {
    /** The body's provider profile. */
    profile: IAutoMoviePhysicalProfile;
    /** The world segment wrappers by bone, read before this integration. */
    segments: readonly AutoMovieEngineXpbdBody[];
    /** The numerical support and motor policy. */
    policy: IAutoMoviePhysicalRecoveryPolicy;
    /** The authored world placements, by bone. */
    targets: Readonly<Record<string, IAutoMovieRigidTransform>>;
    /** The endpoints' authored world velocities, metres per second. */
    velocities?: Readonly<Record<string, IAutoMovieVector3>>;
    /** The endpoints authored motion owns this substep. */
    unavailable?: readonly string[];
    /** The present local time, seconds. */
    time: number;
    /** The substep, seconds. */
    dt: number;
    /**
     * Gravity's magnitude, metres per second squared, positive.
     *
     * @exclusiveMinimum 0
     */
    gravity: number;
    /** The floor's height, metres. */
    floor: number;
    /** The supports' measured contacts this substep. */
    supports: readonly IAutoMovieCollectPhysicalSupports.ISupport[];

    /**
     * The authored centre of mass, velocity and acceleration, world metres.
     *
     * The command a biped's recovery plan stands in for; absent, a centre at
     * rest on the authored segments' poses.
     */
    command?: ISenseInputCommand;
  }

  /** The command object of {@link ISenseInput}. */
  export interface ISenseInputCommand {
    /** The authored mass center, world metres. */
    center: IAutoMovieVector3;
    /** Its authored velocity, metres per second. */
    velocity: IAutoMovieVector3;
    /** Its authored acceleration, metres per second squared. */
    acceleration: IAutoMovieVector3;
  }

  /** The readings, world metres, seconds and newtons. */
  export interface ISense extends ISenseInput {
    /** The policy's supporting limbs, in pattern order. */
    limbs: readonly ILimb[];
    /** The body's centre of mass. */
    center: IAutoMovieVector3;
    /** The centre of mass's velocity, metres per second. */
    velocity: IAutoMovieVector3;
    /** The body's weight. */
    weight: number;
    /** The root segment, which no joint has as its child, and its body. */
    root: ISenseRoot;
    /**
     * A limb's measured floor load: this substep's normal impulse over it.
     *
     * Every limb is read by its place in `limbs`.
     */
    load(limb: number): number;
    /** Whether a floor constraint touches a limb this substep. */
    touching(limb: number): boolean;
    /** Whether a limb's sole stands within the floor's contact skin. */
    grounded(limb: number): boolean;
    /**
     * The spread of a foot carrier's actual sole heights.
     *
     * Over the vertices lowest at its planted pose, toes left out.
     */
    spread(limb: number): number;
    /** A limb's authored support endpoint. */
    authored(limb: number): IAutoMovieVector3;
    /** A limb's actual support endpoint; bone-origin frames stay put. */
    actual(limb: number): IAutoMovieVector3;
    /**
     * A stance foot's support point and world rotation at stance start.
     *
     * Its planted-foot hold keeps them through the stance.
     */
    latch(
      limb: number,
    ): NonNullable<AutoMovieEnginePhysicalStanceSeat.ISeat["anchor"]>;
    /** A limb's swinging mass: its chain and contact carriers, kilograms. */
    legMass(limb: number): number;
    /**
     * How much lower a limb's contact hangs in swing than when planted.
     *
     * Its carriers at their authored attitude, the foot level, carried with
     * the endpoint (`AutoMovieEnginePhysicalSwingReference.prepareHang`).
     */
    hang(limb: number): number;
    /**
     * A limb's support patch: its contact outline on the floor.
     *
     * Seated by the recovery and moved by its landed offset; with a place,
     * the planted outline moved so its endpoint stands there.
     */
    footprint(
      /** The limb whose planted or lifted support patch is read. */
      limb: number,
      /** The recovery state carrying seating and landed offsets. */
      state: Readonly<
        Pick<IAutoMoviePhysicalRecoveryState, "seating" | "offsets">
      >,
      /** An optional horizontal place to move the planted outline to. */
      at?: IAutoMovieVector3,
    ): IAutoMoviePhysicalSupportPatch;
    /**
     * The horizontal offset from a limb's endpoint to its footprint's middle.
     *
     * Read at the planted pose, so an unloading foot's roll moves no aim; a
     * footprint target less this is the endpoint's (Pratt et al., M2V2,
     * Section VII-C2).
     */
    inset(
      /** The limb whose planted-foot inset is read. */
      limb: number,
      /** The recovered offsets applied to the planted pose. */
      offsets: IAutoMoviePhysicalRecoveryState["offsets"],
    ): IAutoMovieVector3;
  }

  /** The root object of {@link ISense}. */
  export interface ISenseRoot {
    /** The profile segment that has no joint as its child. */
    segment: IAutoMoviePhysicalSegment;
    /** The root segment's rigid-body wrapper. */
    body: AutoMovieEngineXpbdBody;
  }

  /** Input for the whole-body centroidal momentum task. */
  /** The body, its goals and the root's gains and demands. */
  export interface ICentroidalTaskInput {
    /** The body's profile: its segments' masses and mass centers. */
    profile: IAutoMoviePhysicalProfile;

    /** The body's rigid segments by bone. */
    segments: readonly AutoMovieEngineXpbdBody[];

    /** Every segment's sampled goal. */
    goals: Readonly<Record<string, IAutoMovieSamplePhysicalTarget.IResult>>;

    /** The root's bone. */
    root: string;

    /** Where the root should stand, with its shifts, world metres. */
    rootGoal: IAutoMovieVector3;

    /** The root's goal velocity, with its shifts, metres per second. */
    rootVelocity: IAutoMovieVector3;

    /** The mass center's stiffness, newtons per metre. */
    stiffness: number;

    /** The mass center's damping, newton seconds per metre. */
    damping: number;

    /** The force's bound, newtons. */
    maximumForce: number;

    /** The gravity force compensated, newtons; zero without compensation. */
    weight: IAutoMovieVector3;

    /** The trunk's orientation demand, newton metres. */
    torque: IAutoMovieVector3;

    /** The native step, seconds. */
    dt: number;
  }

  /** Terms and solution for the capture-point feedback program. */
  /** A 2 x 2 matrix, row by row. */
  export type IIcpControllerQpMatrix = readonly [
    readonly [number, number],
    readonly [number, number],
  ];

  /** What every solve of the program shares. */
  export interface IIcpControllerQpFixed {
    /** The CMP feedback weight, the angular-momentum minimization weight. */
    cmpWeight: number;

    /** The dynamics task's weight. */
    dynamicsWeight: number;

    /** The feedback direction task's weight; zero drops the task. */
    directionWeight: number;

    /** The total feedback's rate weight, over the control period squared. */
    rateWeight: number;

    /** The CoP and CMP feedbacks' own rate weight, over the period squared. */
    copCmpRateWeight: number;

    /** How far inside the support the centre of pressure stays, metres. */
    safeDistance: number;

    /** The control period, seconds. */
    dt: number;
  }

  /** The terms `ICPController` hands the solver each update. */
  export interface IIcpControllerQpInput {
    /** The capture point's error from its plan, dead-banded, metres. */
    error: AutoMovieEnginePhysicalPlanarPolygon.IPoint;

    /**
     * The feed-forward centre of pressure the feedback adds to, metres.
     *
     * It offsets the support constraint (`ConstraintToConvexRegion` l.167-172).
     */
    feedForwardCop: AutoMovieEnginePhysicalPlanarPolygon.IPoint;

    /** The feedback gains K = 1 + K_p in the caller's frame. */
    gains: IIcpControllerQpMatrix;

    /** The CoP feedback weight in the caller's frame. */
    copWeight: IIcpControllerQpMatrix;

    /** The desired feedback, K times the error, of any length. */
    direction: AutoMovieEnginePhysicalPlanarPolygon.IPoint;

    /** The last solution, the rate tasks' objective, metres. */
    previous: IIcpControllerQpSolution;

    /**
     * The support polygon's vertices in any order, metres.
     *
     * Their hull bounds the centre of pressure; empty leaves it free.
     */
    support: readonly AutoMovieEnginePhysicalPlanarPolygon.IPoint[];

    /**
     * The total feedback's bound `|T (dCoP + dCMP)|` per axis.
     *
     * `T` maps into the plan's motion frame; infinite bounds add no row.
     */
    maximum: IIcpControllerQpInputMaximum;

    /** The total feedback's rate bound, m/s; infinite adds no row. */
    rateLimit: number;
  }

  /** The maximum object of {@link IIcpControllerQpInput}. */
  export interface IIcpControllerQpInputMaximum {
    /** The transform into the plan's motion frame. */
    transform: IIcpControllerQpMatrix;
    /** The x-axis feedback bound, metres. */
    x: number;
    /** The y-axis feedback bound, metres. */
    y: number;
  }

  /** The program's solution. */
  export interface IIcpControllerQpSolution {
    /** The centre of pressure's feedback, metres. */
    cop: AutoMovieEnginePhysicalPlanarPolygon.IPoint;

    /** The pivot's offset from the centre of pressure, metres. */
    cmp: AutoMovieEnginePhysicalPlanarPolygon.IPoint;
  }

  /** Inputs and sampled results for prepared push-recovery spans. */
  /** The state just after the first push and the pushes after it. */
  export interface IPrepareDisturbanceSpanInput {
    /** The first push's time, local seconds. */
    seconds: number;

    /** The centre of mass just after it, world metres. */
    center: IAutoMovieVector3;

    /** Its velocity with the push's impulse over the mass added, m/s. */
    velocity: IAutoMovieVector3;

    /** The pendulum's rate, per second (IHMC's omega0). */
    omega: number;

    /** The body's mass, kilograms. */
    mass: number;

    /** Gravity's magnitude, metres per second squared. */
    gravity: number;

    /**
     * The two planted feet.
     *
     * Each sole frame has X forward and Y to the left
     * (`AutoMovieEnginePhysicalSupportSole.foot`).
     */
    feet: readonly IPrepareDisturbanceSpanFoot[];

    /** The authored capture point and rate at the push, held for the span. */
    authored: IPrepareDisturbanceSpanInputAuthored;

    /** The pushes after the first, each its time and velocity jump. */
    pushes?: readonly IPrepareDisturbanceSpanPush[];

    /** The policy's longest step, metres. */
    maximumStep: number;

    /** The policy's reaction time before a step, seconds; zero when absent. */
    reactionSeconds?: number;

    /** The floor's height, metres. */
    floor: number;
  }

  /** The authored object of {@link IPrepareDisturbanceSpanInput}. */
  export interface IPrepareDisturbanceSpanInputAuthored {
    /** The authored capture point, world x and z, metres. */
    position: IPrepareDisturbanceSpanInputAuthoredPosition;
    /** Its horizontal velocity, metres per second. */
    velocity: IPrepareDisturbanceSpanInputAuthoredVelocity;
  }

  /** The authored capture point's horizontal velocity, metres per second. */
  export interface IPrepareDisturbanceSpanInputAuthoredVelocity {
    /** The world x velocity, metres per second. */
    x: number;
    /** The world z velocity, metres per second. */
    z: number;
  }

  /** The authored capture point, world x and z, metres. */
  export interface IPrepareDisturbanceSpanInputAuthoredPosition {
    /** The world x coordinate, metres. */
    x: number;
    /** The world z coordinate, metres. */
    z: number;
  }

  /** A later push of the stated disturbance. */
  export interface IPrepareDisturbanceSpanPush {
    /** When, local seconds. */
    seconds: number;

    /** The centre of mass's velocity jump, metres per second. */
    velocity: IAutoMovieVector3;
  }

  /** A planted foot. */
  export interface IPrepareDisturbanceSpanFoot {
    /** Its endpoint bone. */
    bone: string;

    /** Its side. */
    side: "left" | "right";

    /** Its sole frame, world x and z. */
    frame: IPrepareDisturbanceSpanFootFrame;

    /** Its contact outline in the sole frame. */
    polygon: IPrepareDisturbanceSpanFootPolygonItem[];

    /**
     * Its leg's reach, when known, metres.
     *
     * The hip's horizontal offset from the centre of mass, its height and the
     * chain length; a footstep stays within `√(L² - h²)` of the hip at
     * touchdown.
     */
    leg?: IPrepareDisturbanceSpanFootLeg;
  }

  /** The leg object of {@link IPrepareDisturbanceSpanFoot}. */
  export interface IPrepareDisturbanceSpanFootLeg {
    /** The hip anchor, horizontal world x and z. */
    hip: IPrepareDisturbanceSpanFootLegHip;
    /** The hip height over the floor, metres. */
    height: number;
    /** The leg chain length, metres. */
    length: number;
  }

  /** The hip anchor, horizontal world x and z, metres. */
  export interface IPrepareDisturbanceSpanFootLegHip {
    /** The hip anchor's world x coordinate, metres. */
    x: number;
    /** The hip anchor's world z coordinate, metres. */
    z: number;
  }

  /** The frame object of {@link IPrepareDisturbanceSpanFoot}. */
  export interface IPrepareDisturbanceSpanFootFrame {
    /** The sole origin, world x and z. */
    origin: IPrepareDisturbanceSpanFootFrameOrigin;
    /** The sole forward direction, x and z. */
    forward: IPrepareDisturbanceSpanFootFrameForward;
  }

  /** The sole frame's horizontal forward direction, x and z. */
  export interface IPrepareDisturbanceSpanFootFrameForward {
    /** The x component. */
    x: number;
    /** The z component. */
    z: number;
  }

  /** The sole frame's origin, world x and z, metres. */
  export interface IPrepareDisturbanceSpanFootFrameOrigin {
    /** The world x coordinate, metres. */
    x: number;
    /** The world z coordinate, metres. */
    z: number;
  }

  /** A branch point of the span. */
  export interface IPrepareDisturbanceSpanBranch {
    /** What happens there. */
    kind: "push" | "trigger" | "touchdown" | "standing" | "end" | "fall";

    /** When, local seconds. */
    time: number;

    /** The stepping foot, at a trigger or touchdown. */
    bone?: string;
  }

  /** The response at a time. */
  export interface IPrepareDisturbanceSpanSample {
    /** The walking state the time falls in. */
    phase: "double" | "single" | "toStanding" | "standing" | "after";

    /** Whether the controller's pivot is held on the support. */
    saturated: boolean;

    /** The capture point, world x and z, metres. */
    capture: IPrepareDisturbanceSpanSampleCapture;

    /** Its rate, metres per second. */
    captureVelocity: IPrepareDisturbanceSpanSampleCaptureVelocity;

    /** The centroidal moment pivot, world x and z, metres. */
    pivot: IPrepareDisturbanceSpanSamplePivot;

    /** The centre of mass, world metres, its height held from the push. */
    center: IAutoMovieVector3;

    /** Its velocity, metres per second, horizontal. */
    centerVelocity: IAutoMovieVector3;

    /** Each foot's endpoint on the floor, world metres, by bone. */
    feet: Record<string, IAutoMovieVector3>;

    /** The ground's reaction at the pivot, `m ω² (c - cmp)` and weight, N. */
    reaction: IPrepareDisturbanceSpanSampleReaction;

    /** Each planted foot's share of the reaction, by bone, summing to one. */
    loads: Record<string, number>;
  }

  /** The reaction object of {@link IPrepareDisturbanceSpanSample}. */
  export interface IPrepareDisturbanceSpanSampleReaction {
    /** The point on the floor where the reaction acts, world metres. */
    point: IAutoMovieVector3;
    /** The ground's force, world newtons. */
    force: IAutoMovieVector3;
  }

  /** The pivot object of {@link IPrepareDisturbanceSpanSample}. */
  export interface IPrepareDisturbanceSpanSamplePivot {
    /** The world x coordinate, metres. */
    x: number;
    /** The world z coordinate, metres. */
    z: number;
  }

  /** The captureVelocity object of {@link IPrepareDisturbanceSpanSample}. */
  export interface IPrepareDisturbanceSpanSampleCaptureVelocity {
    /** The world x velocity, metres per second. */
    x: number;
    /** The world z velocity, metres per second. */
    z: number;
  }

  /** The capture object of {@link IPrepareDisturbanceSpanSample}. */
  export interface IPrepareDisturbanceSpanSampleCapture {
    /** The world x coordinate, metres. */
    x: number;
    /** The world z coordinate, metres. */
    z: number;
  }

  /** The prepared span. */
  export interface IPrepareDisturbanceSpanResult {
    /** Its branch points in time order. */
    branches: IPrepareDisturbanceSpanBranch[];

    /** The last recovery step's foot and footstep, if it steps. */
    footstep?: IPrepareDisturbanceSpanResultFootstep;

    /**
     * When the body returns to the physics, local seconds.
     *
     * The response has settled within `maxErrorToStanding` after its last
     * branch point, or falls.
     */
    end: number;

    /**
     * Read the response at a time, in any order.
     *
     * Before the push, the state just after it.
     *
     * @param t Local seconds.
     * @returns The response.
     */
    sample(t: number): IPrepareDisturbanceSpanSample;
  }

  /** The footstep object of {@link IPrepareDisturbanceSpanResult}. */
  export interface IPrepareDisturbanceSpanResultFootstep {
    /** The endpoint bone of the stepping foot. */
    bone: string;
    /** The footstep, world x and z, metres. */
    position: IPrepareDisturbanceSpanResultFootstepPosition;
    /** Whether the footstep is within the policy's reach. */
    viable: boolean;
  }

  /** The recovery footstep, world x and z, metres. */
  export interface IPrepareDisturbanceSpanResultFootstepPosition {
    /** The world x coordinate, metres. */
    x: number;
    /** The world z coordinate, metres. */
    z: number;
  }

  /** One element of `polygon` of `IPrepareDisturbanceSpanFoot`. */
  export interface IPrepareDisturbanceSpanFootPolygonItem {
    /** The forward coordinate in the sole frame, metres. */
    x: number;
    /** The lateral coordinate in the sole frame, metres. */
    y: number;
  }
}
