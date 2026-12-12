import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieGripKind } from "../model/AutoMovieGripKind";
import type { IAutoMoviePose } from "../pose/IAutoMoviePose";
import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";
import type { AutoMovieHumanLimb } from "./AutoMovieHumanLimb";
import type { AutoMovieMotionHumanActionKey } from "./AutoMovieMotionHumanActionKey";
import type { AutoMovieMotionHumanChannelClaim } from "./AutoMovieMotionHumanChannelClaim";
import type { IAutoMovieHumanLimbGoal } from "./IAutoMovieHumanLimbGoal";
import type { IAutoMovieHumanLimbReference } from "./IAutoMovieHumanLimbReference";
import type { IAutoMovieIntent } from "./IAutoMovieIntent";
import type { IAutoMovieMotionHumanActionContext } from "./IAutoMovieMotionHumanActionContext";
import type { IAutoMovieMotionHumanComposed } from "./IAutoMovieMotionHumanComposed";
import type { IAutoMovieMotionHumanDominance } from "./IAutoMovieMotionHumanDominance";
import type { IAutoMovieMotionHumanGraspUse } from "./IAutoMovieMotionHumanGraspUse";
import type { IAutoMovieMotionHumanInterruptRow } from "./IAutoMovieMotionHumanInterruptRow";
import type { IAutoMovieMotionHumanLayer } from "./IAutoMovieMotionHumanLayer";
import type { IAutoMovieMotionHumanPerformer } from "./IAutoMovieMotionHumanPerformer";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";
import type { IAutoMovieMotionHumanPrepared } from "./IAutoMovieMotionHumanPrepared";
import type { IAutoMovieMotionHumanPreparedPart } from "./IAutoMovieMotionHumanPreparedPart";
import type { IAutoMovieMotionHumanSkill } from "./IAutoMovieMotionHumanSkill";
import type { IAutoMovieMotionPropHold } from "./IAutoMovieMotionPropHold";
import type { IAutoMovieMotionPropLaunch } from "./IAutoMovieMotionPropLaunch";
import type { IAutoMovieMotionWeaponContact } from "./IAutoMovieMotionWeaponContact";

/**
 * One scheduled and planned human action with its law, context, film placement
 * and optional transition from another segment. Performance evaluation and
 * motion audits share this identity.
 */
export interface IAutoMovieMotionHumanSegment {
  /** Order within the person's actions. */
  index: number;

  /** Walk-order index of the placed action or its displayable attempt. */
  entry: number;

  /** The action's stable id: its anchor or its name. */
  id: string;

  /** The action. */
  name: AutoMovieMotionHumanActionKey;

  /** Its parameters. */
  params: object;

  /** The context it was prepared in. */
  context: IAutoMovieMotionHumanActionContext;

  /** Its prepared motion, on its own seconds. */
  motion: IAutoMovieMotionHumanPrepared;

  /** Whether the prepared display represents a failed action. */
  attempted?: true;

  /** Film second of its time zero. */
  offset: number;

  /** Film second it becomes active. */
  entryTime: number;

  /** Film second it stops: its cut or its end. */
  end: number;

  /** The transition that entered it, when it follows another action. */
  transition?: IAutoMovieMotionHumanSegment.ITransition;

  /** The contacts that arrested its striking limbs, in time order. */
  stops: readonly IAutoMovieMotionHumanSegment.IStop[];

  /**
   * Prepare its motion again in its own context, once every action is placed:
   * what it reads of the others is then the whole placed film.
   *
   * @param stops The contacts committed on this action, on the film clock.
   * @returns The settled motion or its displayable fallback and findings.
   */
  prepare?: (
    stops: readonly IAutoMovieMotionWeaponContact[],
  ) => IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError>;

  /**
   * The course its carried arms are placed at, solved once on the action as it
   * is shown; none before, or where it carries nothing.
   *
   * @param seconds The film second.
   * @returns The arms' seeds.
   */
  anchors?: (seconds: number) => IAutoMovieMotionHumanComposed.IAnchors;

  /**
   * What its film span shows, on film seconds: its own tracks with its
   * transition, carries, overlays, layers and stops composed as one motion's.
   */
  composed: IAutoMovieMotionHumanComposed;
}

/** Operation-local contracts supporting IAutoMovieMotionHumanSegment. */
export namespace IAutoMovieMotionHumanSegment {
  /** A striking limb's arrest by a contact, as data. */
  export interface IStop {
    /** The weapon that met the contact. */
    weapon: string;

    /** The performer it met. */
    against: string;

    /** The film second of the contact. */
    time: number;

    /** The striking limb. */
    limb: AutoMovieHumanLimb;

    /**
     * The limb's planted goal after it: its end and middle joints as the action
     * displays them at the contact.
     */
    goal: IAutoMovieHumanLimbGoal;
  }

  /** One action placed over a carrier. */
  export interface IOverlay extends IAutoMovieMotionHumanSegment {
    /** The channels, or single digits, it takes from the carrier. */
    channels: readonly AutoMovieMotionHumanChannelClaim[];
  }

  /** One person's state in a performance. */
  export interface IPerson {
    /** The performer. */
    performer: IAutoMovieMotionHumanPerformer;

    /** The resolved skill. */
    skill: IAutoMovieMotionHumanSkill;

    /**
     * The resolved dominant hand and foot
     * (`IAutoMovieMotionHumanPerformer.dominance`, its defaults filled), which
     * every action of the person reads through its context.
     */
    dominance: IAutoMovieMotionHumanDominance;

    /**
     * The actions that carry the body the composition gives the person, overlays
     * aside, in walk order: the placed ones are its first as many as have been
     * placed, and the rest are still to come.
     */
    intended: IAutoMovieIntent[];

    /** Placed actions, in film order. */
    segments: IAutoMovieMotionHumanSegment[];

    /** The entered action at a film second, bound when placement is complete. */
    entered?: (t: number) => IAutoMovieMotionHumanSegment | undefined;

    /**
     * Actions placed over those, in placement order: each takes its claimed
     * channels from the carrier while it runs.
     */
    overlays: IAutoMovieMotionHumanSegment.IOverlay[];

    /** The standing posture before the first action. */
    initial: IAutoMovieMotionHumanPosture;

    /** The pose that posture resolves to, shown before the first action. */
    standing: IAutoMoviePose;

    /**
     * Additive layers over the person's actions, in order, each inside its
     * window.
     */
    layers: IAutoMovieMotionHumanSegment.ILayered[];

    /** What a layer can read. */
    layer: IAutoMovieMotionHumanLayer.IContext;

    /** Props this person's actions left held, in placement order. */
    holds: IAutoMovieMotionHumanSegment.IHeld[];

    /** Quiet breathing in eligible gaps, bound after placement. */
    idle?: IAutoMovieMotionHumanSegment.IIdle;

    /**
     * Prepare the person's actions shown at a film second before it is read;
     * set only while the performance prepares its actions.
     */
    ready?: ((t: number) => void) | undefined;
  }

  /** The finished person's quiet post-action movement. */
  export interface IIdle {
    /** Quiet movement at a film second following the action's end. */
    at(actionEnd: number, time: number): IIdleSample | undefined;

    /** Whether an interval overlaps any of the prepared living holds. */
    moves(start: number, end: number): boolean;

    /** Apply the sample while retaining the posture's support frame. */
    add(posture: IAutoMovieMotionHumanPosture, sample: IIdleSample): IAutoMovieMotionHumanPosture;
  }

  /** Sampled contribution to the held trunk. */
  export interface IIdleSample {
    /** Unitless tidal volume. */
    breath: number;

    /** Sagittal sway, degrees. */
    along: number;

    /** Lateral sway, degrees. */
    across: number;
  }

  /** A layer and the film seconds it runs in. */
  export interface ILayered {
    /** The layer. */
    layer: IAutoMovieMotionHumanLayer;

    /** The second it starts; minus infinity for the whole film. */
    start: number;

    /** The second it ends; infinity for the whole film. */
    end: number;

    /** Seconds over which it comes in and goes out. */
    fade: number;

    /** Its prepared tracks, on film seconds, under its window's mask. */
    part: IAutoMovieMotionHumanPreparedPart;
  }

  /** A prop held across actions. */
  export interface IHeld {
    /** The holding hand. */
    side: "left" | "right";

    /** The prop's subject. */
    prop: string;

    /** The prop affordance the holding hand took, when the grasp named one. */
    site?: string;

    /** The grip kind used at the attachment, when declared. */
    grip?: AutoMovieGripKind;

    /** Whether the acquired grip permits rotation about the named site's axis. */
    axialRoll?: boolean;

    /** The holding fingers' clinical angles. */
    fingers: Readonly<
      Partial<Record<AutoMovieHumanoidBone, readonly [number, number, number]>>
    >;

    /**
     * The action that took hold; absent for a prop held from the film's start
     * (`IAutoMovieMotionHumanProp.held`).
     */
    source?: IAutoMovieMotionHumanSegment;

    /**
     * The prop's frame in the hand's grip frame, for a prop held from the
     * film's start, resolved from its grasp; absent for a hold an action took,
     * which the performance seats where the hand closed on it.
     */
    offset?: IAutoMovieRigidTransform;

    /**
     * The use the grip was chosen for (`IAutoMovieMotionPropHold.use`); absent
     * when it was chosen for its reach alone.
     */
    use?: IAutoMovieMotionHumanGraspUse.IUse;

    /** Film second the hold starts. */
    start: number;

    /** The flight the prop was caught from; taken at rest when absent. */
    caught?: IAutoMovieMotionPropHold.ICapture;

    /** The rebound whose displayed endpoint seats this grip. */
    rebound?: IAutoMovieMotionPropLaunch;

    /** Film second a later action takes the hand over; infinite while none has. */
    end: number;

    /**
     * The order, within the person's actions, of the action that took the hand
     * over at `end`; absent while none has.
     */
    takenBy?: number | undefined;

    /**
     * Whether the action that took the hand over rides a carrier. The carrier
     * is still running then, so the hold ends for it at `end` too, where a
     * hold taken over by the next action still rides every action entered
     * before the takeover.
     */
    riding?: boolean | undefined;

    /**
     * The holding arm in the moving frame the action that took hold left it in,
     * which later actions carry; absent until that action's end is placed.
     */
    carry?: IAutoMovieMotionHumanSegment.ICarry;
  }

  /** A holding arm in its moving frame. */
  export interface ICarry {
    /**
     * The bone whose frame the carry is held in, the moving frame of its pose
     * goal (MoveIt's `mobile_frame_` constraints): the bone the goal of the
     * action that took hold rode, or the chest for a goal in the world, since a
     * held object follows the upper trunk the arms hang from, not the pelvis
     * that turns against it in gait.
     */
    frame: AutoMovieHumanoidBone;

    /** The hand joint in that bone's frame, metres. */
    position: IAutoMovieVector3;

    /** The hand's rotation in that bone's frame. */
    rotation: IAutoMovieQuaternion;

    /** The elbow in that bone's frame, metres: the carry's bend hint. */
    elbow: IAutoMovieVector3;

    /** The arm's solution there. */
    reference: IAutoMovieHumanLimbReference;

    /**
     * The holding hand's finger joints as the action that took hold left them,
     * clinical degrees by bone: the grasp the hand keeps while it carries, as a
     * grasp's `grasp_posture` is held while its object stays attached
     * (`moveit_msgs/Grasp`).
     */
    digits: IAutoMovieMotionHumanPosture["joints"];
  }

  /** The `transition` of `IAutoMovieMotionHumanSegment`. */
  export interface ITransition {
    /** Transition kind. */
    kind: IAutoMovieMotionHumanInterruptRow["kind"];
    /** Offset decay time, seconds. */
    duration: number;
    /** The action it follows. */
    source: IAutoMovieMotionHumanSegment;
    /** Film second of the cut. */
    cut: number;
    /**
     * A pose of the entered action with the difference at the cut laid over it,
     * decayed to the seconds elapsed since. It is present after placement for
     * inertialized blends with positive duration.
     */
    offset?: (elapsed: number, pose: IAutoMoviePose) => IAutoMoviePose;
  }
}
