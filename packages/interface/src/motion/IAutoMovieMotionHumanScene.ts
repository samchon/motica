import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionHumanAidWalk } from "./IAutoMovieMotionHumanAidWalk";
import type { IAutoMovieMotionHumanGait } from "./IAutoMovieMotionHumanGait";
import type { IAutoMovieMotionHumanGroup } from "./IAutoMovieMotionHumanGroup";
import type { IAutoMovieMotionHumanHandrimStroke } from "./IAutoMovieMotionHumanHandrimStroke";
import type { IAutoMovieMotionHumanPunch } from "./IAutoMovieMotionHumanPunch";
import type { IAutoMovieMotionHumanRide } from "./IAutoMovieMotionHumanRide";
import type { IAutoMovieMotionHumanSceneAcknowledgeResponse } from "./IAutoMovieMotionHumanSceneAcknowledgeResponse";
import type { IAutoMovieMotionHumanSceneGlanceBack } from "./IAutoMovieMotionHumanSceneGlanceBack";
import type { IAutoMovieMotionHumanSceneHeldDoorway } from "./IAutoMovieMotionHumanSceneHeldDoorway";
import type { IAutoMovieMotionHumanSceneLookResponse } from "./IAutoMovieMotionHumanSceneLookResponse";
import type { IAutoMovieMotionHumanSceneMarkDeposit } from "./IAutoMovieMotionHumanSceneMarkDeposit";
import type { IAutoMovieMotionHumanSceneOpenDoorway } from "./IAutoMovieMotionHumanSceneOpenDoorway";
import type { IAutoMovieMotionHumanScenePlantedLook } from "./IAutoMovieMotionHumanScenePlantedLook";
import type { IAutoMovieMotionHumanSceneReceptacleDeposit } from "./IAutoMovieMotionHumanSceneReceptacleDeposit";
import type { IAutoMovieMotionHumanSceneRunTravel } from "./IAutoMovieMotionHumanSceneRunTravel";
import type { IAutoMovieMotionHumanSceneStepTurnLook } from "./IAutoMovieMotionHumanSceneStepTurnLook";
import type { IAutoMovieMotionHumanSceneStillResponse } from "./IAutoMovieMotionHumanSceneStillResponse";
import type { IAutoMovieMotionHumanSceneWalkTravel } from "./IAutoMovieMotionHumanSceneWalkTravel";
import type { IAutoMovieMotionHumanSeated } from "./IAutoMovieMotionHumanSeated";
import type { IAutoMovieMotionHumanSit } from "./IAutoMovieMotionHumanSit";
import type { IAutoMovieMotionHumanStageProp } from "./IAutoMovieMotionHumanStageProp";
import type { IAutoMovieMotionHumanSurface } from "./IAutoMovieMotionHumanSurface";
import type { IAutoMovieMotionHumanWalkParams } from "./IAutoMovieMotionHumanWalkParams";
import type { IAutoMovieMotionTarget } from "./IAutoMovieMotionTarget";

/**
 * Inputs of the stock scene templates: short, recognizable beats composed from
 * shipped actions, each with an authored cue, outcome and outgoing state.
 */
export namespace IAutoMovieMotionHumanScene {
  /** A named instant another chain or a cue track supplies. */
  export interface ICue {
    /** The anchor of an earlier action, or a cue track's name. */
    of: string;

    /** The instant of it; the action's decisive instant or start when absent. */
    event?: string;

    /** Seconds after that instant; 0 when absent. */
    offset?: number;
  }

  /** Display of a held digital prop while a carrier keeps the actor seated. */
  export interface IMountedPropDisplay {
    /** The carrier, its seat and any hands or feet that take its sites. */
    ride: IAutoMovieMotionHumanRide.IParams;
    /** Seat placement before the ride. The actor enters seated when absent. */
    mount?: IAutoMovieMotionHumanSit.IParams;
    /** The prop pose and its approach, display and return durations. */
    display: IAutoMovieMotionHumanStageProp.ICue;
    /** The film cue the display's accent meets. Start with the ride when absent. */
    cue?: ICue;
  }

  /** One digital prop display synchronized with a second actor's independent response. */
  export interface IPropCueResponse {
    /** The display's action anchor. */
    anchor: string;
    /** The first actor's held prop cue. */
    display: IAutoMovieMotionHumanStageProp.ICue;
    /** What the second actor independently does when the accent plays. */
    response: PropCueResponse;
  }

  /** A screen posture, planned exit or brief group reaction. */
  export type PropCueResponse = IFallResponse | IExitResponse | IGroupResponse;

  /** A performer settles to the floor at their own mark. */
  export interface IFallResponse {
    /** The response is a screen fall. */
    type: "fall";
    /** Seconds the actor stays down after landing. */
    hold?: number;
  }

  /** A performer leaves along their authored route. */
  export interface IExitResponse {
    /** The response is a walk away. */
    type: "exit";
    /** The actor's path or final mark. */
    walk: IAutoMovieMotionHumanWalkParams;
  }

  /** A performer gives a brief reaction on the cue. */
  export interface IGroupResponse {
    /** The response uses a grounded group reaction. */
    type: "react";
    /** The subject's focus and visible response. */
    reaction: IAutoMovieMotionHumanGroup.IReaction;
  }

  /**
   * A cued or voluntary look toward a target behind or beside the actor, with
   * an explicit choice of how the body answers it.
   */
  export type ILookBack =
    | IAutoMovieMotionHumanSceneGlanceBack
    | IAutoMovieMotionHumanScenePlantedLook
    | IAutoMovieMotionHumanSceneStepTurnLook;

  /** What every look-back shares. */
  export interface ILookCommon {
    /** What is looked at. */
    target: IAutoMovieMotionTarget;

    /** What drew the look; a voluntary look when absent. */
    cue?: "seen" | "signal";

    /** Seconds the look lasts; 0.6 s after the gaze settles when absent. */
    hold?: number;
  }

  /** The travel a glance rides. */
  export type ITravel =
    | IAutoMovieMotionHumanSceneWalkTravel
    | IAutoMovieMotionHumanSceneRunTravel;

  /** A loose prop an actor reaches for. */
  export interface IReachTarget {
    /** The prop's subject. */
    prop: string;

    /** Its grip affordance. */
    handle: string;

    /** Lift height after the grip, metres; the pickup's default when absent. */
    lift?: number;
  }

  /** A reach whose target changes during the approach. */
  export interface IRetarget {
    /** The prop the reach first heads for, never gripped. */
    first: IReachTarget;

    /** The prop the corrected reach takes. */
    second: IReachTarget;

    /**
     * Share of the first reach at which the target changes, from 0 to 1: an
     * early correction near 0.2, a late one near 0.6. It must fall before the
     * first reach's grip closes.
     *
     * @minimum 0
     * @maximum 1
     */
    change: number;

    /** The reaching hand; the right when absent. */
    hand?: AutoMovieHumanSide;
  }

  /** An empty-air rehearsal swing at one scripted cue, with no target contact. */
  export interface IRehearsalSwing {
    /**
     * `novice` is a wide hook that carries the body into a late stumble step
     * before it settles; `composed` is a straight, flowing swing that settles
     * in place.
     */
    style: "novice" | "composed";

    /** The empty point in the air the swing finishes toward, world metres. */
    air: IAutoMovieVector3;

    /** The swinging hand; the rear hand when absent. */
    hand?: IAutoMovieMotionHumanPunch.Hand;

    /** The side the novice's follow-through carries it to. */
    carry?: "left" | "right";

    /** The scripted cue the swing launches on; unsynced when absent. */
    cue?: ICue;

    /** Seconds of the settled stand that ends the beat. */
    settle: number;
  }

  /** Two actors who meet at a restricted passage with an authored priority. */
  export interface IPassage {
    /** The episode's id; each role's actions are anchored under it. */
    id: string;

    /** The first actor. */
    first: IPassageRole;

    /** The second actor. */
    second: IPassageRole;

    /** Which actor passes first while the other yields. */
    priority: "first" | "second";

    /**
     * Seconds the yielding actor waits after the passing actor leaves the
     * passage; 0.3 when absent.
     */
    delay?: number;

    /** Whether the yielding actor nods the passer through. */
    acknowledge?: boolean;
  }

  /** One actor's way through a restricted passage. */
  export interface IPassageRole {
    /** The actor's subject. */
    subject: string;

    /** The floor mark clear of the passage where this actor yields. */
    hold: IAutoMovieVector3;

    /** Floor points through the passage, in this actor's travel order. */
    through: readonly IAutoMovieVector3[];

    /** The floor point beyond the passage where this actor stops. */
    exit: IAutoMovieVector3;

    /** The gait; `normal` when absent. */
    pace?: IAutoMovieMotionHumanGait.WalkPace;
  }

  /** How a listener answers being addressed at a cue. */
  export type IAddressResponse =
    | IAutoMovieMotionHumanSceneLookResponse
    | IAutoMovieMotionHumanSceneAcknowledgeResponse
    | IAutoMovieMotionHumanSceneStillResponse;

  /** A listener's cue-locked answer to a speaker. */
  export interface IAddress {
    /** The speaker's subject. */
    speaker: string;

    /** The cue the listener answers, such as a line's onset on a cue track. */
    cue: ICue;

    /** The authored response. */
    response: IAddressResponse;
  }

  /**
   * One manual wheelchair stroke that first admits the chair through a declared
   * doorway: the registered `wheelchairDoorway` law.
   */
  export interface IWheelchairDoorway extends IAutoMovieMotionHumanHandrimStroke {
    /** The obstacle the doorway belongs to. */
    through: string;

    /** Its opening; its only one when absent. */
    aperture?: string;

    /** Clearance kept free on each side of the wheels, metres; 0.04 when absent. */
    margin?: number;
  }

  /** How the doorway's leaf is handled. */
  export type IDoorway =
    | IAutoMovieMotionHumanSceneOpenDoorway
    | IAutoMovieMotionHumanSceneHeldDoorway;

  /** A wheelchair route through a doorway into a working position. */
  export interface IWheelchairRoute {
    /** The episode's id. */
    id: string;

    /** The first stroke, with the doorway it admits. */
    doorway: IWheelchairDoorway;

    /** Further strokes after the first, whole; 0 when absent. */
    strokes?: number;

    /** How the leaf is handled. */
    leaf: IDoorway;
  }

  /** A cane, crutch or walker route with a mid-route pause and optional help. */
  export interface IAidRoute {
    /** The episode's id. */
    id: string;

    /** The leg before the pause. */
    before: IAutoMovieMotionHumanAidWalk;

    /** Seconds the actor stands with the aid between the legs. */
    pause: number;

    /** The leg after the pause; the route ends at the pause when absent. */
    after?: IAutoMovieMotionHumanAidWalk;

    /** A named partner who comes to the actor's side during the pause. */
    helper?: IAidHelper;
  }

  /** The partner who helps during an aid route's pause. */
  export interface IAidHelper {
    /** The partner's subject. */
    subject: string;

    /** The side of the actor the partner comes to. */
    from: "left" | "right";
  }

  /**
   * The registered `snowboardRide` law: a board ride admitted only with both
   * feet on their bindings, choosing one board edge on the snow at an authored
   * second.
   */
  export interface ISnowboardRide
    extends IAutoMovieMotionHumanSurface.IBoardRideParams {
    /** The edge the turn sets, at `edgeAt`. */
    edge: "leftEdge" | "rightEdge";

    /** Seconds into the ride the chosen edge bites. */
    edgeAt: number;

    /** The snow plane's world height, metres. */
    snow: number;
  }

  /** A snowboard run from acquiring the bindings to its stop or continuation. */
  export interface ISnowboardRun {
    /** The episode's id. */
    id: string;

    /** The arrival point of the step onto the board, world metres. */
    mount: IAutoMovieVector3;

    /** The ride on the board. */
    ride: ISnowboardRide;

    /**
     * Where the rider steps off after a stop, world metres; the rider stays
     * bound for a continuing run when absent.
     */
    dismount?: IAutoMovieVector3;
  }

  /**
   * The registered `sledRide` law: a seated ride on a runner sled's deck,
   * admitted only on a deck wide enough for the seated hips, with an optional
   * grip on the sled's sides.
   */
  export interface ISledRide extends IAutoMovieMotionHumanSit.IParams {
    /**
     * The sled's deck affordance: its declared width, or its footprint's spread
     * along the sled's X, holds the seated hips.
     */
    deck: string;

    /** Hands that hold the sled's sides while riding. */
    grip?: readonly AutoMovieHumanSide[];
  }

  /** A seated sled ride from a stationary entry to a stop and dismount. */
  export interface ISledRun {
    /** The episode's id. */
    id: string;

    /** The ride. Its `hold` covers the authored descent and stop. */
    ride: ISledRide;

    /** Where the rider stands up to. */
    exit?: "front" | "left" | "right";
  }

  /** Sit, open a laptop's lid if it is closed, type and stop. */
  export interface ILaptopSession {
    /** The chair seat to sit on. */
    seat: IAutoMovieMotionHumanSeated.ISeat;

    /** The laptop's subject. */
    laptop: string;

    /** The lid's staged closing travel, degrees; 0 for an open lid. */
    closed: number;

    /** The text to type. */
    text: string;

    /** The hand that opens the lid; the right when absent. */
    hand?: AutoMovieHumanSide;

    /** Seconds the sit holds before the lid is reached; 0.3 when absent. */
    settle?: number;
  }

  /** Clear a mug from a counter and set it down for the next person. */
  export interface IClearMug {
    /** The mug's subject. */
    mug: string;

    /** The mug's grip affordance. */
    handle: string;

    /** The carrying hand; the right when absent. */
    hand?: AutoMovieHumanSide;

    /** Where the actor walks with the mug, when it is not already in reach. */
    walk?: IAutoMovieMotionHumanWalkParams;

    /** Where the mug goes. */
    deposit: IDeposit;
  }

  /** A deposit into a receptacle socket or onto a world mark. */
  export type IDeposit =
    | IAutoMovieMotionHumanSceneReceptacleDeposit
    | IAutoMovieMotionHumanSceneMarkDeposit;

  /** Wipe a surface with a held cleaning item, then set the item down. */
  export interface IWipeAndStow {
    /** The cleaning item's subject. */
    item: string;

    /** Its grip affordance. */
    handle: string;

    /** The surface point the wipe circles, as a wipe target. */
    on: IAutoMovieMotionTarget;

    /** Circles; the wipe's default when absent. */
    count?: number;

    /** The wiping hand; the right when absent. */
    hand?: AutoMovieHumanSide;

    /** Where the item rests afterward. */
    stow: IDeposit;
  }

  /** A human partner's beat with a dog that has a cued attention window. */
  export interface IDogPartner {
    /** The dog's subject. */
    dog: string;

    /** The cue the partner answers, such as the dog's `attendOff`. */
    cue: ICue;

    /** The contact site on the dog the partner approaches. */
    site: string;

    /** The touching hand; the right when absent. */
    hand?: AutoMovieHumanSide;

    /** Whether the partner touches the dog or only approaches. */
    touch: boolean;
  }
}
