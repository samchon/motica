import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanKneel,
  IAutoMovieMotionHumanPutDownWorld,
  IAutoMovieMotionHumanTracePolyline,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieMotionHumanChain } from "../chain/AutoMovieMotionHumanChain";
import {
  prepareHumanBottleOpening,
} from "../internal/container-opening/prepareHumanBottleOpening";
import {
  prepareHumanJarOpening,
} from "../internal/container-opening/prepareHumanJarOpening";
import { prepareHumanMop } from "../internal/floor-cleaning/prepareHumanMop";
import { prepareHumanSweep } from "../internal/floor-cleaning/prepareHumanSweep";
import { prepareHumanVacuum } from "../internal/floor-cleaning/prepareHumanVacuum";
import {
  prepareHumanChopstickPinch,
} from "../internal/utensil-actions/prepareHumanChopstickPinch";
import {
  prepareHumanCutWithKnifeAndFork,
} from "../internal/utensil-actions/prepareHumanCutWithKnifeAndFork";
import { prepareHumanSnip } from "../internal/utensil-actions/prepareHumanSnip";
import { prepareHumanScoop } from "../internal/utensil-actions/prepareHumanScoop";
import { prepareHumanDrill } from "../internal/workshop-actions/prepareHumanDrill";
import { playHumanWheelService } from "../internal/workshop-actions/playHumanWheelService";
import { prepareHumanCrankJack } from "../internal/workshop-actions/prepareHumanCrankJack";
import { prepareHumanFastenerTurn } from "../internal/workshop-actions/prepareHumanFastenerTurn";
import { prepareHumanWheelReseat } from "../internal/workshop-actions/prepareHumanWheelReseat";
import {
  prepareHumanWrenchTurn,
} from "../internal/workshop-actions/prepareHumanWrenchTurn";

/** Action templates for utensils, cleaning implements and workshop tools. */
export namespace AutoMovieMotionHumanUtensilTasks {
  /**
   * Mate a held wrench to a driven fastener, turn it and withdraw.
   *
   * At `engaged` the wrench's working frame coincides with the fastener's.
   * The fastener reaches its new angle at `turned`. The hand keeps the
   * wrench through `returned`.
   *
   * @param context The mating sites, entered hand and authored turn.
   * @returns The prepared turn, decisive at `turned`, or the retained preparation and its findings.
   * Reports custody, travel, timing or reach refusals.
   * @mechanics delegated
   */
  export function turnFastener(
    context: IAutoMovieMotionHumanActionContext<IFastenerTurn>,
  ): ReturnType<typeof prepareHumanFastenerTurn> {
    return prepareHumanFastenerTurn(context);
  }

  /**
   * Take a jack's handle, move it through a stroke, then open the hand.
   *
   * The handle drives its hinge from `engaged` to `turned`. Any follower
   * lift and attached load move with the jack's own declared mechanism.
   *
   * @param context The jack handle, free hand, timing and signed travel.
   * @returns The stroke, decisive at `turned`, or the available preparation and its findings.
   * Reports hand, hinge, travel, timing and reach refusals.
   * @mechanics delegated
   */
  export function crankJack(
    context: IAutoMovieMotionHumanActionContext<IJackCrank>,
  ): ReturnType<typeof prepareHumanCrankJack> {
    return prepareHumanCrankJack(context);
  }

  /**
   * Withdraw and refit a wheel with both hands at its opposed grip sites.
   *
   * Enter with the lead hand on the seated wheel. The other hand takes its
   * site at `supported`. The wheel moves out along the hub's axle to `removed`
   * and stays between the hands until they return it. At `mounted` the hub
   * takes custody and both hands open.
   *
   * @param context The two mating sockets, support site, axial clearance and timing.
   * @returns The removal and installation, decisive at `mounted`, or the
   *   available preparation and its custody, layout, reach or timing findings.
   * @mechanics delegated
   */
  export function reseatWheel(
    context: IAutoMovieMotionHumanActionContext<IWheelReseat>,
  ): ReturnType<typeof prepareHumanWheelReseat> {
    return prepareHumanWheelReseat(context);
  }

  /**
   * Append a kneeling wheel-service sequence to a performer's action chain.
   *
   * Stage the seated wheel and fastener on the hub and the wrench at its
   * set-down location. The sequence loosens the fastener, raises the jack,
   * withdraws and reseats the same wheel, lowers the jack and tightens the
   * fastener. Give both arrivals when the jack needs a different kneeling
   * position. The composition supplies the placements and stroke lengths.
   *
   * @param chain The mechanic's chain, entered beside the service assembly.
   * @param props The staged components, hand, kneel and authored courses.
   * @returns The chain with the service actions appended in order.
   * @mechanics delegated
   */
  export function serviceWheel(
    chain: AutoMovieMotionHumanChain,
    props: IWheelService,
  ): AutoMovieMotionHumanChain {
    return playHumanWheelService(chain, props);
  }

  /** One authored reach, rotation and return for the tool or crank. */
  export interface IWheelStroke {
    /** Signed degrees about the mechanism's positive hinge axis. */
    angle: number;
    /**
     * Seconds to reach it, positive.
     *
     * @exclusiveMinimum 0
     */
    approachSeconds: number;
    /**
     * Seconds of the turn, positive.
     *
     * @exclusiveMinimum 0
     */
    strokeSeconds: number;
    /**
     * Seconds to open or withdraw and return, positive.
     *
     * @exclusiveMinimum 0
     */
    returnSeconds: number;
  }

  /** A held wrench driving another prop's hinge. */
  export interface IFastenerTurn extends IWheelStroke {
    /** The held tool and its mating site. */
    wrench: Required<IAutoMovieMotionFrameTargetSite>;
    /** The driven fastener's contact. */
    fastener: Required<IAutoMovieMotionFrameTargetSite>;
    /** The hand holding the wrench. */
    side: AutoMovieHumanSide;
    /** Straight clearance outside the fastener's contact, metres. */
    clearance: number;
  }

  /** A free hand moving the jack's live handle. */
  export interface IJackCrank extends IWheelStroke {
    /** The handle that rides the jack's hinge. */
    handle: Required<IAutoMovieMotionFrameTargetSite>;
    /** The free hand. */
    side: AutoMovieHumanSide;
  }

  /** One bilateral withdrawal and installation of a wheel. */
  export interface IWheelReseat {
    /** The hub's receiving site, with +Y along the outward axle. */
    hub: Required<IAutoMovieMotionFrameTargetSite>;
    /** The wheel's mating site, held by the lead hand as the act begins. */
    wheel: Required<IAutoMovieMotionFrameTargetSite>;
    /** The hand that keeps custody while the wheel travels. */
    lead: AutoMovieHumanSide;
    /** The wheel's site held by the other hand. */
    support: string;
    /** Axial withdrawal in metres, positive and clear of the hub. */
    clearance: number;
    /**
     * Seconds to take the supporting grip, positive.
     *
     * @exclusiveMinimum 0
     */
    braceSeconds: number;
    /**
     * Seconds to withdraw the wheel, positive.
     *
     * @exclusiveMinimum 0
     */
    extractSeconds: number;
    /** Seconds to hold the wheel clear, zero or more. */
    holdSeconds: number;
    /**
     * Seconds to reinstall the wheel, positive.
     *
     * @exclusiveMinimum 0
     */
    installSeconds: number;
    /**
     * Seconds to withdraw the hands after installation, positive.
     *
     * @exclusiveMinimum 0
     */
    releaseSeconds: number;
  }

  /** Props and courses for a complete wheel-service chain. */
  export interface IWheelService {
    /** The wrench's mating site and pickup grip. */
    wrench: IWheelServiceWrench;
    /** The fastener's hinge-mounted contact. */
    fastener: Required<IAutoMovieMotionFrameTargetSite>;
    /** The handle that works the jack. */
    jack: Required<IAutoMovieMotionFrameTargetSite>;
    /** Staged kneeling base, retained for the work. */
    kneel: Omit<IAutoMovieMotionHumanKneel.IParams, "rise">;
    /** Authored arrivals when the jack and wheel need separate kneeling stations. */
    stations?: IWheelServiceStations;
    /** The work hand for the wrench and jack. */
    hand: AutoMovieHumanSide;
    /** The lead wheel handle and the two-handed reseating course. */
    wheel: IWheelReseat & IWheelFastenerGrip;
    /** The loosening turn and wrench clearance. */
    loosen: IWheelStroke & IWheelServiceClearance;
    /** The jack's raising turn. */
    raise: IWheelStroke;
    /** The jack's lowering turn. */
    lower: IWheelStroke;
    /** The tightening turn and wrench clearance. */
    tighten: IWheelStroke & IWheelServiceClearance;
  }

  /**
   * Open and close scissors already held with the blades closed.
   *
   * Stage the thumb on the ring that rides the opening hinge. The blades
   * reach the declared opening at `opened`, begin closing at `closing` and
   * meet at `snipped`. The wrist stays in its entry pose. Stage the material
   * between the blades before entry. The act leaves both the grip and the
   * closed state ready for another snip.
   *
   * @param context The scissors, holding hand, moving ring and phase lengths.
   * @returns The prepared motion, decisive at `snipped`.
   * @throws {Error} If the scissors are unheld, the
   *   ring does not ride a joint with travel, or the timing or digit fit fails.
   * @mechanics delegated
   */
  export function snip(
    context: IAutoMovieMotionHumanActionContext<ISnip>,
  ): ReturnType<typeof prepareHumanSnip> {
    return prepareHumanSnip(context);
  }

  /**
   * Pinch and reopen a pair of hinged chopsticks in the entry grip.
   *
   * The site under the index pad rides the moving upper stick. Its declared
   * hinge travel brings the tips together at `pinched`. They stay together
   * until `opening` and return to their opening at entry by `end`. The lower
   * stick stays in the grip. Stage the tips around the object before entry.
   *
   * @param context The held pair, finger site and phase lengths.
   * @returns The prepared pinch, decisive at `pinched`.
   * @throws {Error} If the pair is unheld, the site
   *   does not ride a joint with travel, or the timing or digit fit fails.
   * @see https://pmc.ncbi.nlm.nih.gov/articles/PMC6938489/
   * @mechanics delegated
   */
  export function pinchChopsticks(
    context: IAutoMovieMotionHumanActionContext<IPinchChopsticks>,
  ): ReturnType<typeof prepareHumanChopstickPinch> {
    return prepareHumanChopstickPinch(context);
  }

  /**
   * Cut with an entered knife grip while the other hand steadies a fork.
   *
   * Stage the fork tines in the food and the blade site at the path's first
   * point. The fork stays in its entry pose. The knife keeps its entry
   * attitude relative to the course and traces the authored blade path from
   * `cutStart` to `cutEnd`. Give the path in metres in the course frame.
   * The scene supplies the food and any separation at `cutEnd`.
   *
   * @param context The held utensils, blade site, course and stroke seconds.
   * @returns The stroke, decisive at `cutEnd`, or the available preparation and its findings.
   * Reports absent custody, an invalid
   *   course or duration, a missing blade site or an unreachable blade key.
   * @see https://pmc.ncbi.nlm.nih.gov/articles/PMC3932548/
   * @mechanics delegated
   */
  export function cutWithKnifeAndFork(
    context: IAutoMovieMotionHumanActionContext<ICutWithKnifeAndFork>,
  ): ReturnType<typeof prepareHumanCutWithKnifeAndFork> {
    return prepareHumanCutWithKnifeAndFork(context);
  }

  /**
   * Scoop and lift with a spoon held at entry.
   *
   * Give the spoon's entry, loading and lifted poses in the dish's frame.
   * The utensil keeps its entry grip. Give `food` to mount a portion on the
   * spoon at `scooped`, then bring its bowl to the mouth with `Face.handToFace`.
   * Put the portion at the spoon's receiving site in the loading pose.
   * Its cut to the face task opens when the lift is complete.
   *
   * @param context The held spoon, course frame, poses and phase lengths.
   * @returns The prepared scoop, decisive at `scooped`.
   * @throws {Error} If the named hand lacks custody or the clock or reach refuses the course.
   * @mechanics delegated
   */
  export function scoop(
    context: IAutoMovieMotionHumanActionContext<IScoop>,
  ): ReturnType<typeof prepareHumanScoop> {
    return prepareHumanScoop(context);
  }

  /** One scoop and lift of a held spoon. */
  export interface IScoop {
    /** The held spoon's subject ID. */
    spoon: string;

    /** The hand already holding the spoon. */
    side: AutoMovieHumanSide;

    /** An independent frame, such as a serving dish's frame. */
    frame: IAutoMovieMotionFrameTarget;

    /** The spoon's entry pose in the course frame. */
    ready: IAutoMovieRigidTransform;

    /** The spoon's loading pose in the course frame. */
    loaded: IAutoMovieRigidTransform;

    /** The spoon's lifted pose in the course frame. */
    lifted: IAutoMovieRigidTransform;

    /** A staged portion that rides the spoon from the loading cue. */
    food?: ISpoonFoodPortion;

    /**
     * Seconds from entry to the loading pose, positive.
     *
     * @exclusiveMinimum 0
     */
    scoopSeconds: number;

    /**
     * Seconds from the loading pose to the lifted pose, positive.
     *
     * @exclusiveMinimum 0
     */
    liftSeconds: number;
  }

  /**
   * Sweep a held broom through one working stroke and recovery.
   *
   * Enter with both hands at the shaft sites. Give the broom poses with the
   * bristles at the floor from entry to `swept`, then at the desired return
   * pose at `recovered`. The hands follow one rigid course on the entered
   * supports. Author bristle clearance, direction and stroke length in the
   * poses.
   *
   * @param context The shaft grips, fixed frame, poses and phase lengths.
   * @returns The broom stroke, decisive at `swept`, or the available
   *   preparation and its timing, course, custody or grip findings.
   * @see https://obis.osha.gov/SLTC/etools/hospital/hazards/ergo/ergo.html
   * @mechanics delegated
   */
  export function sweep(
    context: IAutoMovieMotionHumanActionContext<ITwoHandFloorStroke>,
  ): ReturnType<typeof prepareHumanSweep> {
    return prepareHumanSweep(context);
  }

  /**
   * Push and pull a mop while both hands keep their entry shaft grips.
   *
   * Place the pad on the floor at the three authored poses. The mop reaches
   * the far pose at `pushed` and the return pose at `recovered`. Its fixed
   * frame and the two times determine the course. Stage the poses around the
   * entered stance.
   *
   * @param context The shaft grips, fixed frame, poses and phase lengths.
   * @returns The push and pull, decisive at `pushed`, or the available
   *   preparation and its timing, course, custody or grip findings.
   * @see https://obis.osha.gov/SLTC/etools/hospital/hazards/ergo/ergo.html
   * @mechanics delegated
   */
  export function mop(
    context: IAutoMovieMotionHumanActionContext<ITwoHandFloorStroke>,
  ): ReturnType<typeof prepareHumanMop> {
    return prepareHumanMop(context);
  }

  /**
   * Push and draw back a rigid vacuum head with its handle already held.
   *
   * Give the head's forward limit at `forward` and its return pose at
   * `recovered`. Stage the head on the floor throughout. The hand follows
   * one rigid course on the entry supports. The scene supplies suction and
   * any independent movement of a hose or canister.
   *
   * @param context The handle grip, fixed frame, poses and phase lengths.
   * @returns The vacuum pass, decisive at `forward`, or the available
   *   preparation and its timing, course, custody or grip findings.
   * @see https://obis.osha.gov/SLTC/etools/hospital/hazards/ergo/ergo.html
   * @mechanics delegated
   */
  export function vacuum(
    context: IAutoMovieMotionHumanActionContext<IVacuum>,
  ): ReturnType<typeof prepareHumanVacuum> {
    return prepareHumanVacuum(context);
  }

  /**
   * Turn a separate jar lid and lift it off while holding the jar body still.
   *
   * Enter holding the lid and jar in opposite hands. Give the final engaged
   * pose at `loosened` and the clear pose at `opened`, in the fixed course
   * frame. The caller stages the poses for the closure's thread and seal.
   * Both grips remain after the lift.
   *
   * @param context The lid and jar grips, fixed course and phase lengths.
   * @returns The prepared turn and lift, decisive at `opened`.
   * @throws {Error} For absent custody, invalid
   *   timing or frame, or an unreachable lid key.
   * @see https://pubmed.ncbi.nlm.nih.gov/28027044/
   * @mechanics delegated
   */
  export function openJar(
    context: IAutoMovieMotionHumanActionContext<IOpenJar>,
  ): ReturnType<typeof prepareHumanJarOpening> {
    return prepareHumanJarOpening(context);
  }

  /**
   * Turn a separate screw cap and lift it off a bottle held in the other hand.
   *
   * Enter holding the cap at the bottle neck. Give the final engaged pose at
   * `loosened` and the clear pose at `opened`, in the fixed course frame.
   * The caller stages thread travel and any tamper seal outcome.
   *
   * @param context The cap and bottle grips, fixed course and phase lengths.
   * @returns The prepared turn and lift, decisive at `opened`.
   * @throws {Error} For absent custody, invalid
   *   timing or frame, or an unreachable cap key.
   * @see https://pubmed.ncbi.nlm.nih.gov/21452681/
   * @mechanics delegated
   */
  export function openBottle(
    context: IAutoMovieMotionHumanActionContext<IOpenBottle>,
  ): ReturnType<typeof prepareHumanBottleOpening> {
    return prepareHumanBottleOpening(context);
  }

  /**
   * Turn a held wrench once from its engaged entry pose.
   *
   * Stage its jaws on the fastener at entry. Give ordered wrench poses in a
   * fixed frame on the fastener axis, keeping the socket on-axis at each key.
   * `turned` names the final pose and the grip remains closed. The scene
   * supplies any corresponding fastener turn.
   *
   * @param context The entered grip, frame, via pose and throw.
   * @returns The prepared wrench throw, decisive at `turned`.
   * @throws {Error} For absent custody, invalid
   *   timing or frame, or an unreachable wrench key.
   * @see https://www.ccohs.ca/oshanswers/safety_haz/hand_tools/wrenches.html
   * @mechanics delegated
   */
  export function wrenchTurn(
    context: IAutoMovieMotionHumanActionContext<IWrenchTurn>,
  ): ReturnType<typeof prepareHumanWrenchTurn> {
    return prepareHumanWrenchTurn(context);
  }

  /**
   * Press a drill trigger, feed the bit, withdraw it and release the trigger.
   *
   * Enter with the drill aligned and the bit at `ready`. The index reaches
   * full trigger travel at `feed`. The held bit reaches `depth` at `fed`
   * and returns to `ready` at `withdrawn`, when trigger release begins.
   * Author both points on the bit axis in the work frame. The scene supplies
   * spindle rotation and the response of the workpiece.
   *
   * @param context The held drill, trigger and bit sites, course and times.
   * @returns The drill cycle, decisive at `fed`, or the available preparation and its findings.
   * Reports absent custody, a missing
   *   bit or driven trigger site, invalid timing, or an infeasible fit.
   * @see https://www.bosch-professional.com/binary/manualsmedia/o479476v21_160992A9WR_202408.pdf#page=12
   * @mechanics delegated
   */
  export function drill(
    context: IAutoMovieMotionHumanActionContext<IDrill>,
  ): ReturnType<typeof prepareHumanDrill> {
    return prepareHumanDrill(context);
  }

  /** A scissor cycle starting from the closed position. */
  export interface ISnip {
    /** The scissors held at entry. */
    scissors: string;
    /** The holding hand. */
    side: AutoMovieHumanSide;
    /** The thumb ring riding the opening hinge, `thumbRing` on stock scissors. */
    thumbRing: string;
    /**
     * Positive opening time in seconds.
     *
     * @exclusiveMinimum 0
     */
    openSeconds: number;
    /** Seconds at full opening, zero or greater. */
    dwellSeconds: number;
    /**
     * Positive closing time in seconds.
     *
     * @exclusiveMinimum 0
     */
    closeSeconds: number;
  }

  /** A pinch-and-return cycle for an articulated pair. */
  export interface IPinchChopsticks {
    /** The held prop with both sticks and an opening entry state. */
    chopsticks: string;
    /** The holding hand. */
    side: AutoMovieHumanSide;
    /** A pad contact riding the upper stick's hinge, authored on the prop. */
    indexSite: string;
    /**
     * Positive closing time in seconds.
     *
     * @exclusiveMinimum 0
     */
    pinchSeconds: number;
    /** Seconds at full closure, zero or greater. */
    dwellSeconds: number;
    /**
     * Positive reopening time in seconds.
     *
     * @exclusiveMinimum 0
     */
    openSeconds: number;
  }

  /** A cut on an authored path with a stationary fork. */
  export interface ICutWithKnifeAndFork {
    /** The held knife. */
    knife: string;
    /** The knife hand. */
    knifeSide: AutoMovieHumanSide;
    /** The material blade site that traces the path. */
    blade: string;
    /** The held fork, positioned on the food. */
    fork: string;
    /** The other hand, holding the fork. */
    forkSide: AutoMovieHumanSide;
    /** The path's frame, independent of the knife. */
    course: IAutoMovieMotionFrameTarget;
    /** Blade waypoints in the course frame, metres. */
    path: IAutoMovieMotionHumanTracePolyline;
    /**
     * Positive stroke duration in seconds.
     *
     * @exclusiveMinimum 0
     */
    seconds: number;
  }

  /** Three rigid poses for an entered cleaning implement. */
  export interface IFloorStroke {
    /** The held tool. */
    tool: string;
    /** Fixed world frame for the tool's poses. */
    frame: IAutoMovieMotionFrameTargetWorld;
    /** The tool's displayed pose at entry, relative to `frame`. */
    ready: IAutoMovieRigidTransform;
    /** Pose at the working stroke's far end. */
    far: IAutoMovieRigidTransform;
    /** Pose at the end of recovery. */
    recovered: IAutoMovieRigidTransform;
    /**
     * Positive working stroke duration in seconds.
     *
     * @exclusiveMinimum 0
     */
    strokeSeconds: number;
    /**
     * Positive recovery duration in seconds.
     *
     * @exclusiveMinimum 0
     */
    recoverSeconds: number;
  }

  /** A cleaning stroke with two shaft grips. */
  export interface ITwoHandFloorStroke extends IFloorStroke {
    /** The site held by the left hand at entry. */
    leftGrip: string;
    /** The site held by the right hand at entry. */
    rightGrip: string;
  }

  /** A cleaning stroke with one vacuum handle grip. */
  export interface IVacuum extends IFloorStroke {
    /** The hand holding the vacuum handle. */
    side: AutoMovieHumanSide;
    /** The handle site held at entry. */
    grip: string;
  }

  /** Authored motion of an entered cap or lid relative to a fixed frame. */
  export interface IClosureCourse {
    /** The side holding the cap or lid. */
    side: AutoMovieHumanSide;
    /** The other side, at the body of the container. */
    steady: AutoMovieHumanSide;
    /** The fixed frame in which the two poses are authored. */
    frame: IAutoMovieMotionFrameTarget;
    /** The pose after turning, at the end of thread travel. */
    loosened: IAutoMovieRigidTransform;
    /** The pose after lifting clear of the container. */
    lifted: IAutoMovieRigidTransform;
    /** Positive turn time in seconds. */
    turnSeconds: number;
    /**
     * Positive lift time in seconds.
     *
     * @exclusiveMinimum 0
     */
    liftSeconds: number;
  }

  /** A jar and lid held as separate props. */
  export interface IOpenJar extends IClosureCourse {
    /** The jar body held by `steady`. */
    jar: string;
    /** The separate lid held by `side`. */
    lid: string;
  }

  /** A bottle and screw cap held as separate props. */
  export interface IOpenBottle extends IClosureCourse {
    /** The bottle body held by `steady`. */
    bottle: string;
    /** The separate cap held by `side`. */
    cap: string;
  }

  /** A held wrench's two-key throw from its entry pose. */
  export interface IWrenchTurn {
    /** The held wrench. */
    wrench: string;
    /** The holding hand. */
    side: AutoMovieHumanSide;
    /** A fixed frame on the fastener axis. */
    frame: IAutoMovieMotionFrameTarget;
    /** Intermediate wrench pose in the fastener frame. */
    via: IAutoMovieRigidTransform;
    /** Final wrench pose in the fastener frame. */
    turned: IAutoMovieRigidTransform;
    /**
     * Positive seconds from entry to the via pose.
     *
     * @exclusiveMinimum 0
     */
    firstSeconds: number;
    /**
     * Positive seconds from the via pose to the final pose.
     *
     * @exclusiveMinimum 0
     */
    finishSeconds: number;
  }

  /** One timed drill trigger and feed cycle. */
  export interface IDrill {
    /** The held drill. */
    drill: string;
    /** The holding hand. */
    side: AutoMovieHumanSide;
    /** Index pad site that rides the trigger slider. */
    trigger: string;
    /** Material bit site on the drill's axis. */
    bit: string;
    /** Frame independent of the drill, with the bit axis staged at entry. */
    work: IAutoMovieMotionFrameTarget;
    /** Entry and withdrawal point in the work frame, metres. */
    ready: IAutoMovieVector3;
    /** End of feed in the work frame, metres. */
    depth: IAutoMovieVector3;
    /**
     * Positive seconds to press the trigger.
     *
     * @exclusiveMinimum 0
     */
    squeezeSeconds: number;
    /**
     * Positive seconds to feed the bit.
     *
     * @exclusiveMinimum 0
     */
    feedSeconds: number;
    /**
     * Positive seconds to withdraw the bit.
     *
     * @exclusiveMinimum 0
     */
    withdrawSeconds: number;
    /**
     * Positive seconds to release the trigger.
     *
     * @exclusiveMinimum 0
     */
    releaseSeconds: number;
  }


  /** The held wrench, its bite site and its storage place. */
  interface IWheelServiceWrench {
    site: Required<IAutoMovieMotionFrameTargetSite>;
    grip: string;
    rest: Omit<IAutoMovieMotionHumanPutDownWorld, "type" | "prop" | "hand">;
  }

  /** The authored approach stations for the jack and wheel. */
  interface IWheelServiceStations {
    /** Walk and kneel where the placed jack handle is reachable. */
    jack: IJackServiceStation;
    /** The walk back to the wheel station, where the entry kneel is repeated. */
    wheel: IAutoMovieMotionHumanWalkParams;
  }

  /** The approach action and kneeling support at the jack. */
  interface IJackServiceStation {
    walk: IAutoMovieMotionHumanWalkParams;
    kneel: Omit<IAutoMovieMotionHumanKneel.IParams, "rise">;
  }

  /** The grip used while reseating a fastener. */
  interface IWheelFastenerGrip {
    grip: string;
  }

  /** The clearance required for a wheel-service stroke. */
  interface IWheelServiceClearance {
    clearance: number;
  }

  /** The prepared food portion and its receiving site on the spoon. */
  interface ISpoonFoodPortion {
    /** The portion's subject ID. */
    prop: string;
    /** The spoon's receiving site. */
    point: string;
  }
}
