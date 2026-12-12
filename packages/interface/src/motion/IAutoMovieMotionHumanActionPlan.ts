import type { IAutoMovieHumanoidSurfaces } from "../pose/IAutoMovieHumanoidSurfaces";
import type { AutoMovieMotionHumanChannel } from "./AutoMovieMotionHumanChannel";
import type { AutoMovieMotionHumanChannelClaim } from "./AutoMovieMotionHumanChannelClaim";
import type { IAutoMovieHumanLimbGoal } from "./IAutoMovieHumanLimbGoal";
import type { IAutoMovieHumanPostureRotation } from "./IAutoMovieHumanPostureRotation";
import type { IAutoMovieMotionDrive } from "./IAutoMovieMotionDrive";
import type { IAutoMovieMotionEvent } from "./IAutoMovieMotionEvent";
import type { IAutoMovieMotionFrameSample } from "./IAutoMovieMotionFrameSample";
import type { IAutoMovieMotionHumanAuthoring } from "./IAutoMovieMotionHumanAuthoring";
import type { IAutoMovieMotionHumanBalance } from "./IAutoMovieMotionHumanBalance";
import type { IAutoMovieMotionHumanBase } from "./IAutoMovieMotionHumanBase";
import type { IAutoMovieMotionHumanContactWindow } from "./IAutoMovieMotionHumanContactWindow";
import type { IAutoMovieMotionHumanDefault } from "./IAutoMovieMotionHumanDefault";
import type { IAutoMovieMotionHumanEvaluation } from "./IAutoMovieMotionHumanEvaluation";
import type { IAutoMovieMotionHumanFlight } from "./IAutoMovieMotionHumanFlight";
import type { IAutoMovieMotionHumanFollow } from "./IAutoMovieMotionHumanFollow";
import type { IAutoMovieMotionHumanForceSustainedInput } from "./IAutoMovieMotionHumanForceSustainedInput";
import type { IAutoMovieMotionHumanPerformerReader } from "./IAutoMovieMotionHumanPerformerReader";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";
import type { IAutoMovieMotionHumanPreparedPosture } from "./IAutoMovieMotionHumanPreparedPosture";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieMotionHumanUseTool } from "./IAutoMovieMotionHumanUseTool";
import type { IAutoMovieMotionHumanVariation } from "./IAutoMovieMotionHumanVariation";
import type { IAutoMovieMotionPropDrive } from "./IAutoMovieMotionPropDrive";
import type { IAutoMovieMotionPropHold } from "./IAutoMovieMotionPropHold";
import type { IAutoMovieMotionPropLaunch } from "./IAutoMovieMotionPropLaunch";
import type { IAutoMovieMotionPropMount } from "./IAutoMovieMotionPropMount";
import type { IAutoMovieMotionPropWear } from "./IAutoMovieMotionPropWear";
import type { IAutoMovieMotionSlot } from "./IAutoMovieMotionSlot";
import type { IAutoMovieMotionWeaponContact } from "./IAutoMovieMotionWeaponContact";
import type { IAutoMovieMotionWeaponPath } from "./IAutoMovieMotionWeaponPath";
import type { IAutoMovieMotionWieldedTool } from "./IAutoMovieMotionWieldedTool";

/**
 * An action occurrence prepared for sampling on its own clock.
 *
 * Posture sampling is independent of the frame grid.
 */
export interface IAutoMovieMotionHumanActionPlan {
  /** Admitted goal movements retained when this plan becomes another plan's base. */
  armChoices?: IAutoMovieHumanLimbGoal.Choices;

  /**
   * Duration, seconds; positive.
   *
   * @exclusiveMinimum 0
   */
  end: number;

  /** Named instants in seconds from the action start. */
  events: IAutoMovieMotionEvent[];

  /** Contact windows, shares of the duration. */
  contacts: IAutoMovieMotionHumanContactWindow[];

  /**
   * The balance window this plan actually uses, or null when its balance is
   * off.
   */
  balanceWindow?: IAutoMovieMotionHumanBalance.Window;

  /**
   * Physical phase in action seconds. Null marks a kinematic outcome of a
   * physical law. Omission preserves its whole-span judgement.
   */
  physicalWindow?: IAutoMovieMotionHumanActionPlan.IPhysicalWindow | null;

  /**
   * Constant posture over `[start, end)` in action seconds.
   */
  still?: {
    /** First action second, inclusive. */
    start: number;

    /** Last action second, exclusive. */
    end: number;
  };

  /**
   * Reusable leg fit over `[start, end)` in action seconds.
   *
   * The root, heading, trunk, and both legs' goals and joints stay constant.
   */
  legsStill?: {
    /** First action second, inclusive. */
    start: number;

    /** Last action second, exclusive. */
    end: number;
  };

  /**
   * The channels the plan's own movements write, when it is composed of part
   * primitives over a base: what an overlay takes from its carrier. Absent for
   * a plan that writes the whole body.
   */
  channels?: readonly AutoMovieMotionHumanChannelClaim[];

  /**
   * Windows in which a channel reads another performer live.
   *
   * An independent read omits that channel so it need not read the partner.
   */
  follows?: readonly IAutoMovieMotionHumanFollow[];

  /**
   * Claimed channels whose authored transport starts from the displayed entry
   * pose. Their planned movement already includes acquisition from the carrier.
   * Release of these channels still follows the overlay handback.
   */
  enteredChannels?: readonly AutoMovieMotionHumanChannel[];

  /**
   * What this instance lets an overlay take, where its parameters decide it
   * apart from its law (`IAutoMovieMotionHumanActionLaw.yields`): a carry in
   * one hand yields its free arm, one in both hands none. The law's when
   * absent.
   */
  yields?: readonly AutoMovieMotionHumanChannelClaim[];

  /**
   * New support base at action end. Omit to carry the entry base forward.
   */
  base?: IAutoMovieMotionHumanBase;

  /**
   * The tool the action works with in a hand: the held prop and which of its
   * affordances are its working point and its edge. Another performer's law
   * that answers this action (a parry of a cut, a flinch from a muzzle) reads
   * the tool here through `IAutoMovieMotionHumanActionContext.action`. Absent
   * for an action performed with the bare body.
   */
  wields?: IAutoMovieMotionWieldedTool;

  /**
   * The name of the event in `events` at the decisive instant (an impact, a
   * landing, a grip), when the action has one. A cut at this event ends at the same action second.
   */
  contact?: string;

  /**
   * Seconds from the start to the contact a feint pretends: the instant its
   * committed twin would land, which an observer who takes the feint for the
   * real action prepares for. Present only on an action that shows a decisive
   * instant it never reaches, so it never accompanies `contact`.
   */
  feigned?: number;

  /** The tool's contact and work frame for a tool-use plan. */
  offers?: IAutoMovieMotionHumanUseTool.IOffer;

  /** Read every posture channel at a second of the action. */
  posture: IAutoMovieMotionHumanActionPlan.Read;

  /**
   * Prepare a reusable reader for one channel demand.
   *
   * Only requested channels are current. Use `posture` if this hook is absent.
   *
   * @param channels The channels the reader's consumer inspects.
   * @returns The reader to reuse for every second of that demand.
   */
  preparePosture?(
    channels: readonly AutoMovieMotionHumanChannel[],
  ): IAutoMovieMotionHumanActionPlan.Read;

  /**
   * The root's frame and its motion in closed form, for a plan that knows its
   * root's derivatives (a trajectory, a glide, a carried ride).
   *
   * Its transform equals the posture's root and heading at the same second. An
   * action carried over this plan reads its carrier's motion here instead of a
   * central difference of `posture`
   * (`IAutoMovieMotionHumanActionContext.ICarrier.frame`).
   *
   * @param t Seconds since the action's start, within its duration.
   * @returns The root frame and its velocity, acceleration and spin.
   */
  root?(t: number): IAutoMovieMotionFrameSample;

  /**
   * Settle the plan against placed performers, props, and stops.
   *
   * Call in dependency order after placement, stop commitment, and flight
   * resolution. The new plan carries the solved posture and contacts. The
   * original stays provisional and can be prepared again after a stop.
   *
   * @returns The settled plan and its findings. A refusal retains only the
   *   usable part of the plan, or `null` if nothing could be placed.
   */
  prepare?(): IAutoMovieResult<
    IAutoMovieMotionHumanActionPlan,
    IAutoMovieMotionError,
    IAutoMovieMotionHumanActionPlan | null
  >;

  /**
   * Verify participant body contacts after the placed body display records
   * exist and before preparing grip hand trajectories, hits or soft props. The
   * reader takes film seconds and resolves the displayed bones for this role.
   * The interval is supplied when the performance places the plan and uses that
   * action's actual entry and end, including any cut.
   *
   * @param prepareBones Prepare the displayed bone reader for the bones the
   *   verification inspects on the film clock.
   * @param interval The inclusive film-second range played by this action.
   */
  verifyDisplayed?(
    prepareBones: IAutoMovieMotionHumanPerformerReader["prepareBones"],
    interval?: IAutoMovieMotionHumanActionPlan.IDisplayedInterval,
  ): readonly IAutoMovieMotionError[] | undefined;

  /** Prepare the posture track's writer after the action is placed and composed. */
  preparePlaced?: IAutoMovieMotionHumanPreparedPosture["preparePlaced"];

  /**
   * Props this action leaves held: each persists into the performer's later
   * actions until one of them declares its own grip window on that hand for
   * that prop (a put-down, a hand-over, a drink), which takes the hand over.
   * While a hold persists and the active action does not drive that hand, the
   * performance carries the hand with the trunk and keeps its fingers, and the
   * prop rides the hand.
   */
  holds?: readonly IAutoMovieMotionPropHold[];

  /**
   * Props this action puts on the performer's body: from its instant the prop
   * rides the named bone with the offset it has there, as a worn hat, holster
   * or watch does, until a later grip takes it off
   * (`IAutoMovieMotionHumanProp.worn`).
   */
  wears?: readonly IAutoMovieMotionPropWear[];

  /**
   * Props this action sets on another prop's socket: an arrow nocked on a bow's
   * string. From its instant the prop rides that socket, posed where the other
   * prop's articulations put it at every second (the arrow drawn with the
   * string), until a later grip takes it off: a prop parented to a socket in
   * the scene graph, as a worn prop is to a bone.
   */
  mounts?: readonly IAutoMovieMotionPropMount[];

  /**
   * Articulations of props this action moves: a door's hinge the hand swings, a
   * trigger it presses, a slider it draws. Each writes the travel of one
   * articulation over a window of the action; the performance poses the prop by
   * them (`AutoMovieMotionHumanPerformance.state`), and after a drive ends its
   * last travel holds. A drive writes travel only, never the prop's frame.
   */
  drives?: readonly IAutoMovieMotionPropDrive[];

  /**
   * Joints of other entities this action drives through closed travel
   * profiles (`AutoMovieMotionHumanGrip.drive`): a knob, a crank, a lever, a
   * door by its handle. Each profile runs on the action's seconds; the
   * performance poses the entity by it as it does a drive, and after the
   * profile ends its last value holds. None when absent.
   */
  joints?: readonly IAutoMovieMotionDrive[];

  /**
   * The cues this action gives other entities. Prepared parts record them
   * in `IAutoMovieMotionHumanPreparedPart.cues`. The performance publishes
   * each on its entity's cue track in film seconds before that entity plans.
   * None when absent.
   */
  cues?: readonly IAutoMovieMotionHumanAuthoring.ICue[];

  /**
   * Props this action sets flying: a thrown bottle at the hand's opening, an
   * arrow at the loose, a ball at the trigger's break. From its second the prop
   * leaves every grip and flies from the launch's point and velocity until its
   * flight ends (`AutoMovieMotionHumanPerformance.flights`).
   */
  launches?: readonly IAutoMovieMotionPropLaunch[];

  /**
   * The slots this action occupies and when, in seconds since its start: a
   * seat, a handle, a ladder's steadying stand. The performance shifts them to
   * film seconds and refuses one slot held by two holders at once; none when
   * absent.
   */
  claims?: readonly IAutoMovieMotionSlot.IClaim[];

  /**
   * The defaults this action's plan consumed, each with the value used and
   * whether the law overrode it, in the order its parts read them: the report a
   * reviewer reads to see which numbers the law did not state; none when
   * absent.
   */
  defaults?: readonly IAutoMovieMotionHumanDefault.IUse[];

  /**
   * The skill ranges this action's plan read, each with the value used and its
   * basis, in the order its parts read them: the report beside `defaults` that
   * shows how the performer's skill, style and the instance's scatter set the
   * law's measured quantities; none when absent.
   */
  variations?: readonly IAutoMovieMotionHumanVariation.IUse[];

  /**
   * Joint ranges this action narrows over windows of its own seconds
   * (`IAutoMovieMotionHumanAuthoring.ILimit`): the performance composes them
   * into a time-dependent projection that the posture resolver and the arm
   * planner fit within, so a narrowing never breaks a contact after the fit.
   * None when absent.
   */
  limits?: readonly IAutoMovieMotionHumanAuthoring.ILimit[];

  /**
   * Sustained forces this action puts on other performers, in seconds since
   * its start. Prepared parts record them in
   * `IAutoMovieMotionHumanPreparedPart.forces`. The performance clips each
   * force to the played interval and shifts it to film seconds. It adds the
   * force to its subject and places the subject's actions again. None when absent.
   */
  forces?: readonly IAutoMovieMotionHumanForceSustainedInput[];

  /**
   * Hands this action drives with no contact window, such as a wave or a point.
   * A hand with a contact window is driven anyway. An action that drives a held
   * hand without taking its prop over is refused.
   */
  hands?: readonly ("left" | "right")[];

  /**
   * Striking surfaces this action moves on free paths, for the performance's
   * simultaneous-contact resolution: every active weapon of every person is
   * stopped at its first contact with another person's colliders, in time
   * order, each later weapon seeing the earlier stops
   * (`AutoMovieEngineCompositionContact.prepareResolveContactEvents`).
   */
  weapons?: readonly IAutoMovieMotionWeaponPath[];

  /**
   * Receive this action's resolved contacts, once, after the schedule is placed
   * and before any pose is shown; a law that takes them replaces its own
   * contact scan. A stop changes the pose only, never the duration, the events
   * or the decisive instant.
   *
   * @param events This action's weapons' first contacts, in time order.
   */
  stop?(events: readonly IAutoMovieMotionWeaponContact[]): void;

  /**
   * Where within its target region a strike is aimed, as an offset from the
   * region's own point on the region's tangent plane, when this repeat of the
   * strike varies. The striker's aim, the defence that answers it and the
   * strike's record all read this one value, so they agree on the point.
   * Absent, the strike is aimed at the region's own point.
   */
  aimed?: IAutoMovieHumanoidSurfaces.ITangent;

  /**
   * The plan whose posture still writes the arm goals this plan's posture
   * replaced by the arm's angles (a traced arm, `trajectoryArmGoal`): a law-side
   * judgement of a goal (a strike's event on its target, a carried hold's
   * frame) reads it. Absent, the plan writes its own goals.
   */
  goals?: IAutoMovieMotionHumanActionPlan;

  /**
   * The span in which the body flies, touching nothing, and the angular
   * momentum it flies with. The performance turns the composed body through it
   * after placement: the shape the carrier, its
   * overlays and its layers give, integrated by conserved angular momentum,
   * handed back through `airborne`. Absent for an action with no flight, or one
   * whose flight does not turn.
   */
  flight?: IAutoMovieMotionHumanFlight;

  /**
   * Receive the flight's whole-body rotation, once, after placement and the
   * contacts and before any pose is shown. The returned reader applies that
   * rotation from take-off to touchdown. The duration, events and decisive
   * instant still come from this plan.
   *
   * @param rotation The rotation at a second of this action, seconds since its
   *   start.
   * @returns The settled posture reader or the finding that prevents it.
   */
  airborne?(
    rotation: (t: number) => IAutoMovieHumanPostureRotation,
  ): IAutoMovieResult<
    IAutoMovieMotionHumanActionPlan.Read,
    IAutoMovieMotionError,
    null
  >;
}

/** Prepared terms shared by an action plan and its readers. */
export namespace IAutoMovieMotionHumanActionPlan {
  /**
   * Read a borrowed posture at an action second.
   *
   * @param t Seconds since the action's start, clamped to its span.
   * @param projection A genuine same-body ROM projector lent to this read.
   *   Every direct joint is projected. An unknown function falls back to
   *   ordinary admission.
   * @param evaluation The context lent to this read, forwarded unchanged to
   *   the plans and primitives it reads and never retained.
   */
  export type Read = (
    t: number,
    projection?: IAutoMovieMotionHumanPosture.Projection,
    evaluation?: IAutoMovieMotionHumanEvaluation,
  ) => IAutoMovieMotionHumanPosture;

  /** The closed range of the placed action, in film seconds. */
  export interface IDisplayedInterval {
    /** The instant the action becomes active. */
    readonly start: number;

    /** The action's realized end, including a cut when present. */
    readonly end: number;
  }

  /** The closed physical phase on the plan's own clock, in seconds. */
  export interface IPhysicalWindow {
    /** Seconds from the action start to the beginning of the physical phase. */
    start: number;

    /** Seconds from the action start to the end of the physical phase. */
    end: number;
  }
}
