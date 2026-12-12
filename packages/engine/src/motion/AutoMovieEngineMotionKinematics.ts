import type {
  IAutoMovieChainBone,
  IAutoMovieFitChainToTargetProps,
  IAutoMovieJointAxes,
  IAutoMovieJointPose,
  IAutoMoviePose,
  IAutoMoviePrepareChainFit,
  IAutoMoviePreparedChainPlant,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieSeededChainFit,
  IAutoMovieSkeletonPoseResolution,
  IAutoMovieSolvedChainPlant,
  IAutoMovieSwivelNear,
  IAutoMovieSwivelSeed,
  IAutoMovieVector3,
} from "@automovie/interface";

import { root as continueHingedOrientationRoot } from "../internal/hinged-arm-fit/continue-hinged-orientation/root";
import { bindChainFitOptions } from "../internal/motion-chain/bindChainFitOptions";
import type { ILimb as IPrepareChainFitLimb } from "../internal/motion-chain/prepare-chain-fit/ILimb";
import type { ILimbOptions as IPrepareChainFitLimbOptions } from "../internal/motion-chain/prepare-chain-fit/ILimbOptions";
import type { IWorkspace as IPrepareChainFitWorkspace } from "../internal/motion-chain/prepare-chain-fit/IWorkspace";
import { prepareChainFit } from "../internal/motion-chain/prepareChainFit";
import { prepareChainFitSource } from "../internal/motion-chain/prepareChainFitSource";
import { prepareChainFitWorkspace } from "../internal/motion-chain/prepareChainFitWorkspace";
import { prepareSeededChainFitLimb as prepareChainFitLimb } from "../internal/motion-chain/prepareSeededChainFitLimb";
import { prepareSolveChainContinuation } from "../internal/motion-chain/prepareSolveChainContinuation";
import { prepareSolveChainFit } from "../internal/motion-chain/prepareSolveChainFit";
import { kinematicsPrepareFitChainToTarget } from "../internal/motion-kinematics/kinematicsPrepareFitChainToTarget";
import { kinematicsPrepareFitHingedChainCandidate } from "../internal/motion-kinematics/kinematicsPrepareFitHingedChainCandidate";
import { kinematicsPrepareFitHingedRotationError } from "../internal/motion-kinematics/kinematicsPrepareFitHingedRotationError";
import { kinematicsPrepareFitSeededChainToTarget } from "../internal/motion-kinematics/kinematicsPrepareFitSeededChainToTarget";
import { kinematicsPrepareHingedChainAt } from "../internal/motion-kinematics/kinematicsPrepareHingedChainAt";
import { kinematicsPrepareReadHingedChainSeed } from "../internal/motion-kinematics/kinematicsPrepareReadHingedChainSeed";
import type { AutoMovieEngineChainContinuationObserver } from "./AutoMovieEngineChainContinuationObserver";

/** Public articulated-chain fitting operations for Auto Movie Engine Motion. */
export namespace AutoMovieEngineMotionKinematics {
  /**
   * Reads the admitted lower prefix and final projected orientation immediately.
   */
  export type IChainEffectorReading = (
    rotation: IAutoMovieQuaternion,
    position: () => IAutoMovieVector3,
  ) => void;

  /**
   * A uniquely admitted root return carries its facts.
   */
  export interface IOrientationRooted {
    /**
     * Set by the continuation on the one result it admits.
     */
    rooted?: IOrientationRoot;
  }

  /**
   * Actual local uniqueness and work facts; no trajectory or goal is certified.
   */
  export interface IOrientationRoot {
    /**
     * Selected hinge branch of this actual result.
     */
    readonly branch: number;
    /**
     * Selected swivel in degrees, including its original zero sign.
     */
    readonly swivel: number;
    /**
     * Finite isolated roots proposed over the full swivel turn.
     */
    readonly proposals: number;
    /**
     * In-bracket roots actually sent through physical verification.
     */
    readonly trials: number;
    /**
     * Physically admitted in-bracket candidates; always one for an issued read.
     */
    readonly accepted: number;
  }

  /**
   * A chain placed at a swivel.
   */
  export interface IHingedChainPlacement extends IAutoMovieSeededChainFit {
    /**
     * How far the target lies beyond the branch's legal shell, metres.
     */
    shortfall: number;

    /**
     * Whether the range of motion moved a joint off the swivel's own pose.
     */
    clamped: boolean;

    /**
     * The request's obstruction read at the swivel's own mid and end joints
     * (`IAutoMovieFitChainToTargetProps.obstruction`); 0 without one, positive
     * where the chain passes through what the fit keeps clear of.
     */
    blocked: number;
  }

  /**
   * A chain's joint angles at a swivel before the range of motion applies:
   * Tolani, Goswami and Badler's theta_1 to theta_7 (2000, sections 3.2.3 and
   * 3.2.4), clinical degrees, the end joint's three read as one spherical joint
   * on its own basis.
   */
  export interface IHingedChainFreeFit {
    /**
     * The root joint (theta_1 to theta_3).
     */
    upper: IAutoMovieJointPose;

    /**
     * The mid joint, its hinge only (theta_4).
     */
    lower: IAutoMovieJointPose;

    /**
     * The end joint relative to the hinge-only mid bone (theta_5 to theta_7),
     * its twist the distal twist the mid bone takes on a limb that twists
     * distally; null without a requested effector rotation.
     */
    effector: IAutoMovieJointPose | null;

    /**
     * Both Euler charts of the root and the end joint (Tolani, Goswami and
     * Badler 2000, section 3.3: two families of solutions for each, so four
     * combinations), each read without a range: the principal and the
     * alternate, in that order.
     */
    charts: IHingedChainCharts;
  }

  /**
   * A joint's two Euler readings: the principal chart, then the alternate.
   */
  export type IHingedChainJointCharts = readonly [
    IAutoMovieJointPose,
    IAutoMovieJointPose,
  ];

  /**
   * The root's and the end joint's two Euler readings.
   */
  export interface IHingedChainCharts {
    /**
     * The root joint's (theta_1 to theta_3).
     */
    upper: IHingedChainJointCharts;

    /**
     * The end joint's (theta_5 to theta_7); null without an effector rotation.
     */
    effector: IHingedChainJointCharts | null;
  }

  /**
   * A chain prepared for several independent targets in model metres.
   *
   * Keep the rig, topology, source and reference poses, mappings and callbacks
   * unchanged while it is in use. Results borrow the source root and unrelated
   * joints, so keep those unchanged too. It holds no target and no answer of an
   * earlier one: `prepareSolveSeededChainFit` fits one target
   * and `prepareSolveContinuedChainFit` continues a curve to one.
   */
  export interface ISeededChainFitWorkspace {
    /** The prepared source: its request, rest geometry and rig. */
    readonly chain: IPrepareChainFitWorkspace;

    /** The placer of the source's prescribed swivels. */
    readonly placer: IHingedChainPlacer;

    /**
     * Read a fit result's actual effector rotation in the same resolved model
     * frame. The pose must be this workspace's result, with its root, ancestors
     * and intermediate joints unchanged; a result with null preparation uses
     * full FK.
     *
     * States actual rotation, fit-result admission and unchanged non-chain
     * dependencies. Signature only; prepare delegates to the chain-frame
     * reader. No body is declared here. The signature computes no frame. The
     * producer documents the joint scan and constant-size FK. The producer owns
     * prepared-frame reuse. The signature acquires nothing.
     */
    rotation(pose: IAutoMoviePose): IAutoMovieQuaternion;

    /**
     * Actual joint centre and rotation after projection, in the same model
     * frame as fit targets.
     */
    effector(pose: IAutoMoviePose): IAutoMovieChainBone;
  }

  /**
   * Fixed rig, original pose, chain and clinical mappings of a synchronous goal
   * search.
   */
  export type ISeededChainFitSource = Pick<
    IAutoMovieFitChainToTargetProps,
    "skeleton" | "pose" | "chain" | "topology" | "jointAxes" | "restFrames"
  >;

  /**
   * Live goal/search fields; target points remain the bound workspace's fit
   * input.
   */
  export type ISeededChainFitOptions = Omit<
    IAutoMovieFitChainToTargetProps,
    keyof ISeededChainFitSource | "target"
  >;

  /** A source prepared once for changing fit options (`bindSeededChainFit`). */
  export interface ISeededChainFitPreparedSource {
    /** The prepared chain every set of options shares. */
    readonly chain: IPrepareChainFitWorkspace;

    /** The source pose's frames, when the caller holds them. */
    readonly readAuthored: ISeededChainReadAuthored | undefined;

    /** The rig's immutable pose reader, when the caller holds one. */
    readonly poseResolution: ISeededChainFitSkeletonResolution | undefined;
  }

  /** Authored frame reader admitted by a seeded fit workspace. */
  export type ISeededChainReadAuthored = () => IAutoMovieResolvedBones;

  /** Optional chain-plant preparation used by a seeded fit workspace. */
  export type ISeededChainPlantReader =
    () => IAutoMoviePreparedChainPlant | null;

  /**
   * Scorer for the displayed effector rotation of a hinged candidate: its error,
   * degrees, its mid bone's distal twist kept in the basin of the seed being
   * continued (`near`).
   */
  export type IHingedRotationError = (
    upper: IAutoMovieQuaternion,
    lower: IAutoMovieQuaternion,
    preparedAbove?: IAutoMovieQuaternion,
    near?: IAutoMovieSwivelNear,
  ) => number;

  /** One target of a hinged fit and the seeds its search may start from. */
  export type IHingedChainGoal = Pick<
    IAutoMovieFitChainToTargetProps,
    "target" | "near" | "incumbent"
  >;

  /** Immutable skeleton-pose reader for the source rig and topology. */
  export type ISeededChainFitSkeletonResolution =
    IAutoMovieSkeletonPoseResolution.IRig;

  /**
   * The interface contract (`IAutoMoviePrepareChainFit.IRig`).
   */
  export type IHingedChainFitRig = IAutoMoviePrepareChainFit.IRig;

  /**
   * Prepare fits of a reachable two-bone chain to model-frame targets under the
   * rig's effective ROM, retaining authored non-chain joints: the pose of
   * prepareSolveChainFit's answer, for a caller that continues no fit from it.
   *
   * @param source The fit request without its target.
   * @returns The reader of a target, model metres: the fitted pose.
   */
  export function prepareFitChainToTarget(
    source: Omit<IAutoMovieFitChainToTargetProps, "target">,
  ): (target: IAutoMovieVector3) => IAutoMoviePose {
    return kinematicsPrepareFitChainToTarget(source);
  }

  /**
   * Prepare fits of a chain that retain their seed, branch, swivel and planted
   * result.
   *
   * @param source The fit request without its target.
   * @returns The reader of a target, model metres: the fit.
   */
  export function prepareFitSeededChainToTarget(
    source: Omit<IAutoMovieFitChainToTargetProps, "target">,
  ): (target: IAutoMovieVector3) => IAutoMovieSeededChainFit {
    return kinematicsPrepareFitSeededChainToTarget(source);
  }

  /** Prepare repeated targets for an unchanged source request. */
  export function prepareSeededChainFit(
    source: Omit<IAutoMovieFitChainToTargetProps, "target">,
    readAuthored?: ISeededChainReadAuthored,
    poseResolution?: ISeededChainFitSkeletonResolution,
    plant?: ISeededChainPlantReader,
  ): ISeededChainFitWorkspace {
    return prepareChainFitWorkspace(
      source,
      readAuthored,
      poseResolution,
      plant,
    );
  }

  /**
   * The fit of one target of a prepared chain.
   *
   * The target is in model metres and starts from the workspace's own pose,
   * whatever was fitted before. Keep its coordinates unchanged until the fit
   * returns. `near` is a seed to continue for this target only, in place of the
   * source's own: a prescribed seed is placed in closed form where that
   * placement reaches the target within range and clear of the obstruction, and
   * refined from otherwise; it wins over the source's. `incumbent` is a seed
   * that only starts a swept fit's bounded search and never changes its answer;
   * ignored with `near`. `capture` reads the oriented effector while the fit has
   * it.
   */
  export type ISolveSeededChainFit = (
    target: IAutoMovieVector3,
    near?: IAutoMovieSwivelNear,
    incumbent?: IAutoMovieSwivelSeed,
    capture?: IChainEffectorReading,
  ) => IAutoMovieSeededChainFit;

  /**
   * Prepare the fits of a prepared chain's targets.
   *
   * @param workspace The prepared chain.
   * @returns The reader of a target (`ISolveSeededChainFit`).
   */
  export function prepareSolveSeededChainFit(
    workspace: ISeededChainFitWorkspace,
  ): ISolveSeededChainFit {
    return prepareSolveChainFit(workspace);
  }

  /**
   * The continued fit of one target of a prepared chain: where the effector
   * should reach, model metres, the branch and swivel to continue, and an
   * observer that reports which attempts ran and never changes the answer.
   */
  export type ISolveContinuedChainFit = (
    target: IAutoMovieVector3,
    near: IAutoMovieSwivelNear,
    observe?: AutoMovieEngineChainContinuationObserver,
  ) => IAutoMovieSeededChainFit;

  /**
   * Prepare the continuation of a smooth curve of fits to a prepared chain's
   * targets.
   *
   * The curve's owner supplies the branch and swivel to continue, with a
   * positive tolerance in degrees, and checks the result's effector turn, pole
   * side, range, contacts and branch itself. A two-axis effector first tries
   * its exact orientation roots, then the seed is refined; where neither
   * reaches the target, or the seed is out of range, the whole fit runs cold.
   *
   * @param workspace The prepared chain.
   * @returns The reader of a target (`ISolveContinuedChainFit`).
   */
  export function prepareSolveContinuedChainFit(
    workspace: ISeededChainFitWorkspace,
  ): ISolveContinuedChainFit {
    return prepareSolveChainContinuation(workspace);
  }

  /** Prepare a reusable source for changing fit options and targets. */
  export function prepareSeededChainFitSource(
    source: ISeededChainFitSource,
    readAuthored?: ISeededChainReadAuthored,
    poseResolution?: ISeededChainFitSkeletonResolution,
  ): ISeededChainFitPreparedSource {
    return prepareChainFitSource(source, readAuthored, poseResolution);
  }

  /** Prepare one set of fit options over a prepared source. */
  export function bindSeededChainFit(
    source: ISeededChainFitPreparedSource,
    options: ISeededChainFitOptions,
  ): ISeededChainFitWorkspace {
    return bindChainFitOptions(source, options);
  }

  /**
   * What a limb's chain fits share across every source pose
   * (`prepareSeededChainFitLimb`): the rig, the chain and its clinical tables.
   */
  export type ILimb = IPrepareChainFitLimb;

  /**
   * One source pose's goal options for a limb prepared once
   * (`prepareSeededChainFitLimb`): the fit request's goal fields, the reference
   * given as the chain's own two records, and the source pose's resolved
   * frames where the caller holds them.
   */
  export type ILimbOptions = IPrepareChainFitLimbOptions;

  /**
   * Prepare a limb's chain fits once, for any source pose and goal options.
   *
   * The rig's merged clinical axes, the chain's rig constants, the fit's
   * rig-only readers, the swivel geometry, the hinged placer and the frame
   * demands are prepared here. Each call then reads only its pose: it places
   * the chain from the frame of the chain root's parent and builds the
   * workspace's pose-dependent members, as pinocchio (b4a2283,
   * `include/pinocchio/src/algorithm/kinematics.hxx`) builds its model once and
   * writes only its data per query.
   *
   * A call's workspace equals `prepareSeededChainFit` of the same request, with
   * the same pose resolution and a plant placed from the same chain constants,
   * to the bit. A chain that is not parent to child twice prepares its rig
   * stage from each pose's forward kinematics instead.
   *
   * @param limb The rig, the chain and its clinical tables, unchanged while the
   *   result is in use.
   * @param poseResolution The rig's immutable pose resolution, where the caller
   *   holds one for the same rig and clinical tables.
   * @returns The workspace of a source pose under goal options.
   */
  export function prepareSeededChainFitLimb(
    limb: ILimb,
    poseResolution?: ISeededChainFitSkeletonResolution,
  ): (pose: IAutoMoviePose, options?: ILimbOptions) => ISeededChainFitWorkspace {
    return prepareChainFitLimb(limb, poseResolution);
  }

  /** Read producer-owned orientation-root provenance from one exact fit result. */
  export function seededChainFitOrientationRoot(
    result: IAutoMovieSeededChainFit & IOrientationRooted,
  ): IOrientationRoot | undefined {
    return continueHingedOrientationRoot(result);
  }

  /**
   * Prepare one unchanged source for hinged-chain placements and readings at
   * any target, swivel and bend branch, without searching, building the chain's
   * rig setup once.
   *
   * Each `place` or `free` of the result equals the one of a placer prepared
   * from the same request to the bit, for every request that shares the
   * source's rig, pose, chain, topology, clinical tables, reference, bend hint
   * and effector rotation and differs only in its target, `near` or
   * `obstruction`. The setup (the chain's rig constants, clinical domains and
   * articulation-free frames under the source pose) is built here and each call
   * evaluates only its target's swivel chain, as pinocchio builds its model once
   * and writes only its data per query. Keep the source's fields unchanged while
   * the result is in use; it reads no clock and keeps no answer of an earlier
   * call.
   *
   * @param source The fit request every call shares; its target is not read.
   * @param workspace The source's own chain preparation, where a caller has it.
   * @returns The prepared placer.
   */
  export function prepareHingedChainAt(
    source: IAutoMovieFitChainToTargetProps,
    workspace: IPrepareChainFitWorkspace = prepareChainFit(source),
  ): IHingedChainPlacer {
    return kinematicsPrepareHingedChainAt(source, workspace);
  }

  /**
   * A source prepared for placements at any target (`prepareHingedChainAt`).
   */
  export interface IHingedChainPlacer {
    /**
     * The chain placed at a prescribed swivel and branch without searching, by
     * a request sharing the source's fields.
     */
    place(
      props: IAutoMovieFitChainToTargetProps,
      swivel: number,
      branch: number,
    ): IHingedChainPlacement | null;

    /**
     * The chain's joint angles at a swivel and bend branch before the range of
     * motion applies, with no placement, clamp or projection, by a request
     * sharing the source's fields: the root's and the mid joint's decomposition
     * of the swivel's pose, as `place` decomposes them before its clamp, and,
     * for a requested effector rotation, the end joint's rotation relative to
     * the hinge-only mid bone decomposed on the end joint's clinical basis, as
     * the effector's orientation reads that rotation before it splits the twist
     * and projects. These are the angles theta_1 to theta_7 of Tolani, Goswami
     * and Badler 2000 (Graphical Models 62:353, sections 3.2.3 and 3.2.4) at the
     * swivel, the elbow a pure hinge (theta_4) and the wrist's three angles read
     * as one spherical joint, which a caller choosing the swivel and a free turn
     * of the end rotation compares with the joints' ranges (section 3.3, "Joint
     * limits").
     *
     * The swivel is in degrees, in the frame `IAutoMovieSwivelNear` and the
     * fit's seeds use, and the bend branch, 0 or 1, is clamped to the branches
     * the target has. The angles are clinical degrees; null when the chain is
     * not a hinged two-bone chain or is degenerate.
     */
    free(
      props: IAutoMovieFitChainToTargetProps,
      swivel: number,
      branch: number,
    ): IHingedChainFreeFit | null;
  }

  /**
   * Prepare the swivel and bend branch of a posed hinged chain, in the frame the
   * fit's seeds, `IAutoMovieSwivelNear` and the placer use.
   *
   * The branch is the one whose hinge articulation is nearest the given mid
   * joint's; the swivel is the root's turn about the root-to-target line past the
   * aim of that branch (`AutoMovieEngineHingedArmSwivel.prepareRead`); the twist
   * is the mid joint's own, where it has one.
   *
   * @param source The fit request without its target.
   * @returns The reader of the posed effector's place, model metres, and the
   * posed root and mid joints, clinical degrees: the seed; null when the chain is
   * not a hinged two-bone chain or is degenerate.
   */
  export function prepareReadHingedChainSeed(
    source: Omit<IAutoMovieFitChainToTargetProps, "target">,
  ): (
    target: IAutoMovieVector3,
    upper: IAutoMovieJointPose,
    lower: IAutoMovieJointPose,
  ) => IAutoMovieSwivelSeed | null {
    return kinematicsPrepareReadHingedChainSeed(source);
  }

  /**
   * Prepare the scores of the displayed effector-rotation error of one chain's
   * hinged candidates.
   *
   * @param source The fit request without its target.
   * @param prepared The chain's preparation.
   * @param axes The mid bone's axes.
   * @param rotation The requested effector rotation.
   * @param rig The rig of the same unchanged source workspace.
   * @returns The reader of a candidate: its error, degrees.
   */
  export function prepareFitHingedRotationError(
    source: Omit<IAutoMovieFitChainToTargetProps, "target">,
    prepared: IAutoMoviePreparedChainPlant,
    axes: IAutoMovieJointAxes,
    rotation: IAutoMovieQuaternion,
    rig?: IHingedChainFitRig,
  ): IHingedRotationError {
    return kinematicsPrepareFitHingedRotationError(
      source,
      prepared,
      axes,
      rotation,
      rig,
    );
  }

  /**
   * The hinged chain's candidate: `prepareHingedArmArticulation`'s swivel sweep with
   * each candidate decomposed through the prepared clinical domains, scored first
   * by the rig's ROM overshoot plus the request's `obstruction` of the
   * candidate's mid and end joints, and then by one continuous cost: the
   * requested effector rotation's error in degrees (when one is requested), plus
   * two degrees per unit of the mid joint's swing away from the bend hint's side
   * of the root-to-target axis (`1 - cos`; without a hint, the side the posed
   * hinge already bends toward, see `preparePosedHingeSwing`), plus, when the request
   * carries a `referencePose` (a grid-free reference such as the solution at a
   * contact event, never the previous frame, so a pose stays a pure function of
   * time), the degrees the root and mid joints turn away from it, with the
   * clinical effort as a vanishing tie-break. The cost is continuous in the
   * target, so the chosen swivel moves continuously as a target moves and jumps
   * only where two separate minima tie exactly; the reference term then decides
   * the tie toward the reference's side. The weights are provisional, as no
   * source fixes them. Under this continuous cost the cold fit starts in closed
   * form: without a requested rotation at the side term's peak, the pole of
   * two-bone IK, which alone answers when no reference
   * or obstruction is asked; with one, at the swivel needing the least end-joint
   * articulation (`prepareHingedRotationStart`, or `prepareHingedTwistStart` on a limb whose
   * mid segment twists distally). It searches locally and keeps a legal result
   * whose rotation is met; the full sweep runs otherwise and when the limb has no
   * side. Before either, a requested rotation on a limb without distal twist
   * whose end joint has one immobile axis (an ankle) is answered with no search:
   * such a joint takes the rotation only where the rotation demanded of it reads
   * that axis neutral, at most two swivels a bend branch in closed form
   * (`prepareImmobileAxisSwivels`), and the best of them under the same score is the fit
   * when it is legal and the rotation is met. A limb whose mid segment twists
   * distally (an arm) offers one candidate the same way: the swivel nearest the
   * hint's pole that its end joint's box (`prepareDistalEndSwivelArcs`) and its mid
   * segment's twist range (`AutoMovieEngineDistalTwistSwivelRange`) both admit, an interval end
   * in closed form (`prepareDistalEndSwivelNearest`); with a reference pose, the box's
   * alone, since the reference's turn then ranks beside the hint. Where that
   * candidate does not answer, the sweep is bounded from below by the least the
   * end joint must miss the rotation by at each swivel (`prepareDistalEndSwivelMiss`)
   * or, when greater, the least the mid segment's twist range must
   * (`AutoMovieEngineDistalTwistSwivelRange`'s miss), besides the hint's side, so a rotation no
   * swivel lets the wrist take is fitted by scoring only the swivels near the
   * least miss, with the full sweep's choice. One degree of joint turn from the
   * reference counts as much as one degree of effector error (times the request's
   * `referenceWeight`, 1 when omitted), so the reference's side is kept unless a
   * turn buys at least as much accuracy; and the hint's side is worth 2 degrees
   * per unit of `1 - cos` (4 degrees for the opposite side), enough to decide
   * between otherwise equal swivels while never outweighing a visible effector
   * error. A request continuing a nearby fit (`near`) refines that fit's seed
   * instead of sweeping, and the candidate carries the seed it was chosen at. A
   * request whose bend is the place a completed elbow search chose (`placed`)
   * searches locally from that place's pole and answers there when legal,
   * sweeping only where it is not. A request with a `strain` ranks the swivels by
   * task priority instead (Siciliano and Slotine 1991): legality, then the hand's
   * rotation error, two errors in one bucket of the joints' tolerance
   * (`AutoMovieEngineRomTolerance`) being one (a quantisation, so the ranking is transitive and
   * its choice independent of the order candidates are met in; the rotation's
   * certified miss bounds that first key, so swivels whose miss lies in a later
   * bucket are not scored), then the turn from a `referencePose` when one is
   * given (which keeps a stroke's side), else the strain, with no bend hint; the
   * candidate carries the value it was chosen by, so a caller ranking keys by
   * their fits reads one continuous value (Berge's maximum theorem) instead of a
   * measure taken at another search's argmin. Under that ranking a candidate at a
   * swivel where the closed form shows the rotation met (inside the end joint's
   * box arcs, its mid segment's twist inside its range) is ranked in the first
   * bucket without its error being measured; the chosen candidate's error is
   * measured for the value, and a choice whose measured bucket differs from the
   * one it was ranked by is searched again with every error measured. A continued
   * fit tries the closed-form candidates lying by its seed before refining it
   * (`hingedSwivelNear`), on a limb with an immobile end axis the root of that
   * axis nearest its seed, so a knee keeps the side its seed chose (Tolani,
   * Goswami and Badler 2000, section 3.2.4, the feasible swivel nearest the
   * desired one), and a cold fit whose rotation's certified miss exceeds the
   * tolerance at every swivel skips the pole start that could not be accepted. A
   * continued fit starts inside the root's feasible interval overlapping its
   * seed's (`prepareHingedSwivelFeasible`) and the admitted arc overlapping its seed's,
   * and reports an interval's vanishing instead of jumping to another. A cold fit
   * with no obstruction whose root's box refuses every swivel (a hip whose
   * flexion the target takes past its range on the whole swivel circle) has no
   * legal candidate: its least overshoot is searched for from the swivels at
   * which each limit of the box is least violated (`prepareBoxLeastSwivels`, Tolani,
   * Goswami and Badler 2000, section 3.2.3), not by the sweep.
   * @param source The fit request without its target, with merged axes.
   * @param prepared The chain's preparation.
   * @param axes The mid bone's axes; its flexion is the hinge.
   * @param rotation A requested effector rotation, ranked before the hint's side
   * when given.
   * @param rig The rig of the same unchanged source workspace, carrying the upper
   * joint's prepared swing region; source-only basis, reference, hinge range
   * and posed swing are shared, while every candidate score and callback
   * remains target-local.
   * @returns The reader of a target with its seeds: the candidate, or null for a
   * degenerate chain.
   */
  export function prepareFitHingedChainCandidate(
    source: Omit<IAutoMovieFitChainToTargetProps, "target">,
    prepared: IAutoMoviePreparedChainPlant,
    axes: IAutoMovieJointAxes,
    rotation: IAutoMovieQuaternion | undefined,
    rig: IHingedChainFitRig,
  ): (goal: IHingedChainGoal) => IAutoMovieSolvedChainPlant | null {
    return kinematicsPrepareFitHingedChainCandidate(
      source,
      prepared,
      axes,
      rotation,
      rig,
    );
  }
}
