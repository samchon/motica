import type { IAutoMovieMotionHumanDefaultBodyScaling } from "./IAutoMovieMotionHumanDefaultBodyScaling";
import type { IAutoMovieMotionHumanDefaultCited } from "./IAutoMovieMotionHumanDefaultCited";
import type { IAutoMovieMotionHumanDefaultDerived } from "./IAutoMovieMotionHumanDefaultDerived";
import type { IAutoMovieMotionHumanDefaultLoadScaling } from "./IAutoMovieMotionHumanDefaultLoadScaling";
import type { IAutoMovieMotionHumanDefaultProvisional } from "./IAutoMovieMotionHumanDefaultProvisional";

/**
 * A value a mechanism uses when the law states none: a movement time, a give's
 * stiffness, a clearance margin, a contact's tolerance. Each value has a
 * basis: derived from the body or a measurement by a named formula, cited
 * from a study, or provisional with the measurement that would settle it.
 * Prepared parts record their uses in `IAutoMovieMotionHumanPreparedPart.defaults`.
 * Action plans report their uses in `IAutoMovieMotionHumanActionPlan.defaults`.
 * Each override requires a citation.
 */
export namespace IAutoMovieMotionHumanDefault {
  /**
   * The keys, one closed union, grouped by the mechanism that reads them.
   *
   * - `contact.*`: the tolerances a held contact keeps: a point's distance, a
   *   turn's angle (the engine's ROM tolerance) and a touch's distance.
   * - `reach.*`: the recourse ladder an out-of-reach goal climbs, the trunk's
   *   lean, a redirected reach's delay and the margin a goal is judged within
   *   reach by.
   * - `clearance.*`, `duck.*`: the margins kept from obstacles and a partner,
   *   and the time a duck grows and fades around the instant an edge passes.
   * - `handover.*`: a hand-over's overlap and shared hold.
   * - `give.*`: a compliant contact's natural frequency, damping and depth.
   * - `grip.*`: the preshape's peak, the closure, the opening, the load phase
   *   and the grasped widths of operated parts.
   * - `place.*`, `lift.*`, `carry.*`: a set-down's straight last stretch, the
   *   angle within which a destination counts as facing up, a lift's height and
   *   a carrying elbow's flexion.
   * - `brace.*`: where along the thigh a palm braced just above the knee lies.
   * - `hang.*`, `ladder.*`: an unloaded leg's knee; how far a limb moving
   *   between holds on a rigid frame draws back off it and how far the hips
   *   hang behind its grip plane; and a fixed ladder's first grip height, the
   *   heading and toe distance a climber may start from.
   * - `rope.*`: a hand's move along a rope and a move's time; a foot lock's
   *   depth below the hands and its feet's offset; how far behind the rear hand
   *   a monkey crawl hooks its feet; a descent's speed, and where and how wide
   *   its feet land.
   * - `cover.*`: a peek's exposure and hold, the gap from a sidled wall and a
   *   window passage's clearance, deepest crouch, pitch and pace.
   * - `carry.ramp`, `carry.rolling`, `carry.boxWidth`, `carry.boxReach`,
   *   `carry.hipAhead`: how long a carried load's hold grows in, a pushed
   *   cart's rolling resistance, and where a box and a child on the hip are
   *   held while a load is not yet a prop.
   * - `drive.*`: an operated part's press, turn, slide and swing.
   * - `step.*`, `balance.*`: a step's length, its first share, its foot
   *   clearance, a footwork step's share of the stance and its period, and the
   *   balance margin.
   * - `stairs.*`: a stair climb's sole clearance over an edge, a planted
   *   sole's margin from an edge, a step's swing share, the ascending trunk's
   *   inclination, the settle on the last tread and the first nosing's
   *   distance.
   * - `wallRun.*`: a wall run's take-off step in, its wall steps' toe heights,
   *   the sole's distance off the face, the cat hang's depth, the sole's
   *   friction on the wall and the seconds of its stances.
   * - `trunk.*`, `crouch.*`, `gaze.*`: how a trunk inclination and twist are
   *   shared along the spine; a crouch's ankle, heel lift and the shares of
   *   its descent at which the ankle and the pelvis peak; and how a gaze is
   *   shared between the eyes, the head and the trunk, with the saccade's and
   *   the turns' timing.
   * - `trace.*`, `press.*`: a traced hand surface's rate and acceleration
   *   limits, and how long a pressed key is held down.
   * - `repeat.*`: a repeated stroke's speed.
   * - `turn.*`, `dance.*`: how far the head's yaw leads the body into a turn,
   *   and the free arms' carriage through a dance turn: the shoulder's
   *   flexion and abduction and the elbow's flexion.
   * - `wipe.*`: the default number of wipes and the radius relative to the
   *   performer's forearm length.
   * - `ride.*`: the share of the balance angle a carried body leans by against
   *   its carrier's horizontal acceleration.
   * - `weapon.*`, `strike.*`: a strike's contact dwell, the settling time of
   *   its through-travel after contact, and its effector's speed at contact as
   *   a share of its peak, for an arm's strike and for a leg's.
   * - `secondary.*`: a secondary motion's frequency and damping.
   */
  export type Key =
    | "contact.point"
    | "contact.turn"
    | "contact.touch"
    | "reach.recourse"
    | "reach.lean"
    | "reach.redirectDelay"
    | "reach.margin"
    | "clearance.margin"
    | "clearance.partner"
    | "clearance.armSwing"
    | "handover.overlap"
    | "handover.hold"
    | "give.frequency"
    | "give.damping"
    | "give.depth"
    | "grip.preshapePeak"
    | "grip.closure"
    | "grip.open"
    | "grip.load"
    | "grip.width.button"
    | "grip.width.knob"
    | "grip.width.slider"
    | "grip.width.hinge"
    | "grip.width.body"
    | "place.setback"
    | "place.upward"
    | "lift.height"
    | "carry.elbow"
    | "brace.thighShare"
    | "hang.knee"
    | "hang.clearance"
    | "hang.back"
    | "ladder.gripDrop"
    | "ladder.facing"
    | "ladder.near"
    | "rope.step"
    | "rope.beat"
    | "rope.lock"
    | "rope.split"
    | "rope.hooked"
    | "rope.descent"
    | "rope.standOff"
    | "rope.stance"
    | "cover.exposure"
    | "cover.hold"
    | "cover.offset"
    | "cover.sillMargin"
    | "cover.crouch"
    | "cover.pitch"
    | "cover.creep"
    | "carry.ramp"
    | "carry.rolling"
    | "carry.boxWidth"
    | "carry.boxReach"
    | "carry.hipAhead"
    | "drive.press"
    | "drive.turn"
    | "drive.slide"
    | "drive.swing"
    | "step.length"
    | "step.firstShare"
    | "step.clearance"
    | "step.stanceShare"
    | "step.period"
    | "stairs.clearance"
    | "stairs.edge"
    | "stairs.swingShare"
    | "stairs.lean"
    | "stairs.settle"
    | "stairs.start"
    | "wallRun.stepIn"
    | "wallRun.first"
    | "wallRun.second"
    | "wallRun.sole"
    | "wallRun.hang"
    | "wallRun.friction"
    | "wallRun.beat"
    | "wallRun.set"
    | "balance.margin"
    | "trunk.share.lumbar"
    | "trunk.share.thoracic"
    | "trunk.share.cervical"
    | "trunk.twist.thoracic"
    | "trunk.twist.lumbar"
    | "crouch.ankle"
    | "crouch.heel"
    | "crouch.anklePeak"
    | "crouch.pelvisPeak"
    | "gaze.eyeShare"
    | "gaze.headShare"
    | "gaze.headDown"
    | "gaze.headUp"
    | "gaze.trunkYaw"
    | "gaze.saccadeBase"
    | "gaze.saccadeRate"
    | "gaze.turnBase"
    | "gaze.turnRate"
    | "gaze.cuedLag"
    | "duck.margin"
    | "duck.lead"
    | "trace.velocity"
    | "trace.acceleration"
    | "press.hold"
    | "press.hover"
    | "press.travel"
    | "press.string"
    | "repeat.speed"
    | "turn.headLead"
    | "dance.carriageShoulder"
    | "dance.carriageAbduction"
    | "dance.carriageElbow"
    | "wipe.count"
    | "wipe.radiusShare"
    | "stretch.enter"
    | "stretch.hold"
    | "stretch.mild"
    | "stretch.moderate"
    | "stretch.overheadShoulder"
    | "stretch.overheadElbow"
    | "selfAction.yawn"
    | "selfAction.yawnRise"
    | "handstand.entry"
    | "handstand.fold"
    | "ride.leanShare"
    | "compress.limit"
    | "weapon.tail"
    | "weapon.dwell"
    | "clinch.hold"
    | "strike.impactSpeed.arm"
    | "strike.impactSpeed.leg"
    | "secondary.frequency"
    | "secondary.damping"
    | "cut.reflex"
    | "cut.quick"
    | "cut.smooth"
    | "cut.deliberate";

  /**
   * The unit a default's value is stated in: metres, metres per second,
   * metres per second squared, seconds, seconds per degree, degrees, hertz,
   * kilograms, or empty for a share, a ratio or a ladder.
   */
  export type Unit =
    | "m"
    | "m/s"
    | "m/s^2"
    | "s"
    | "s/degree"
    | "degrees"
    | "Hz"
    | "kg"
    | "";

  /**
   * One rung of the recourse ladder an out-of-reach goal climbs, tried in
   * order until the goal is within reach: stoop or squat, rise onto the toes,
   * lean the trunk, turn the base, or step.
   */
  export type Recourse = "lower" | "rise" | "lean" | "turn" | "step";

  /**
   * A default's value: a number in the entry's unit, or the recourse ladder
   * (`reach.recourse`).
   */
  export type Value = number | readonly Recourse[];

  /** A default's value, its unit, its basis and how it scales. */
  export interface IEntry {
    /** The key. */
    key: Key;

    /** The value, in `unit`; at the scaling's reference where one is declared. */
    value: Value;

    /** The unit of `value`. */
    unit: Unit;

    /** Where the value comes from. */
    source: ISource;

    /**
     * How the value scales with the occurrence: with the body, or linearly
     * with a load's mass. The value is used as stated when absent.
     */
    scaling?: IScaling;
  }

  /**
   * A default's basis: derived from the body or a measurement by a formula, a
   * study, or a pending measurement.
   */
  export type ISource =
    | IAutoMovieMotionHumanDefaultDerived
    | IAutoMovieMotionHumanDefaultCited
    | IAutoMovieMotionHumanDefaultProvisional;

  /** How a default's value scales with the occurrence. */
  export type IScaling =
    | IAutoMovieMotionHumanDefaultBodyScaling
    | IAutoMovieMotionHumanDefaultLoadScaling;

  /** One measured point of a load scaling. */
  export interface IPoint {
    /** The load's mass, kilograms. */
    mass: number;

    /** The value at that mass, in the entry's unit. */
    value: number;
  }

  /** What a mechanism asks for when it reads a default. */
  export interface IValue {
    /** The key. */
    key: Key;

    /**
     * The load's mass, kilograms, for an entry scaled by load; ignored by
     * other entries.
     */
    load?: number;
  }

  /** A request for a numeric default. */
  export interface INumericValue extends IValue {
    /** The key of a scalar entry. */
    key: Exclude<Key, "reach.recourse">;
  }

  /**
   * A default as read: its value for this occurrence and the use the reading
   * command adds to its part.
   */
  export interface IValued {
    /** The value used, in the entry's unit, scaled and overridden as declared. */
    value: Value;

    /** The consumption to report. */
    use: IUse;
  }

  /**
   * A numeric default as read (`AutoMovieMotionHumanDefaults.number`): every
   * key but the recourse ladder.
   */
  export interface INumbered {
    /** The value used, in the entry's unit, scaled and overridden as declared. */
    value: number;

    /** The consumption to report. */
    use: IUse;
  }

  /**
   * One consumption, as a plan reports it: one entry per fact, read alone
   * without the entry table.
   */
  export interface IUse {
    /** The key. */
    key: Key;

    /** The value used, in `unit`. */
    value: Value;

    /** The entry's unit. */
    unit: Unit;

    /**
     * The basis of this value: the entry's source, the override's citation,
     * or the derivation that scaled it.
     */
    source: ISource;

    /** Whether the act's override replaced the entry. */
    overridden: boolean;
  }

  /** A law's override of one default, with the citation that justifies it. */
  export interface IOverride {
    /** The key. */
    key: Key;

    /** The value the act uses instead, in the entry's unit. */
    value: Value;

    /** The citation that justifies the override; never empty. */
    citation: string;
  }

  /** An act's overrides. */
  export interface IOverrides {
    /** The overrides, each key at most once. */
    overrides: readonly IOverride[];
  }
}
