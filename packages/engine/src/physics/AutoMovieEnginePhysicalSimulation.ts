import type {
  IAutoMovieAuditPhysicalOutcomes,
  IAutoMoviePerformanceMode,
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalCoupledTargetFit,
  IAutoMoviePhysicalFrame,
  IAutoMoviePhysicalHandoff,
  IAutoMoviePhysicalOwnershipEvent,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSimulation,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMoviePhysicsCache,
  IAutoMovieProjectPhysicalTargets,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieSamplePhysicalTarget,
} from "@automovie/interface";

import { capturePhysicalSimulationCheckpoint } from "../internal/physical-checkpoint/capturePhysicalSimulationCheckpoint";
import { checkpointPhysicalSimulation } from "../internal/physical-checkpoint/checkpointPhysicalSimulation";
import { restorePhysicalSimulationCheckpoint } from "../internal/physical-checkpoint/restorePhysicalSimulationCheckpoint";
import { isPhysicalActuatorChain } from "../internal/physical-contact-targets/isPhysicalActuatorChain";
import { preparePhysicalTargetSampler } from "../internal/physical-contact-targets/preparePhysicalTargetSampler";
import {
  prepareSamplePhysicalAuthoredTargets,
} from "../internal/physical-contact-targets/prepareSamplePhysicalAuthoredTargets";
import { prepareFitPhysicalWholeBodyTarget } from "../internal/physical-contact-tracking/prepareFitPhysicalWholeBodyTarget";
import { admitPhysicalOutcomes } from "../internal/physical-outcomes/admitPhysicalOutcomes";
import { auditPhysicalOutcomes } from "../internal/physical-outcomes/auditPhysicalOutcomes";
import { prepareCheckPhysicalReturnPath } from "../internal/physical-outcomes/prepareCheckPhysicalReturnPath";
import { physicalInputDigest } from "../internal/physical-playback/physicalInputDigest";
import { prepareSamplePhysicalOwnership } from "../internal/physical-playback/prepareSamplePhysicalOwnership";
import { admitPhysicalBody } from "../internal/physical-simulation/admitPhysicalBody";
import { admitPhysicalSimulation } from "../internal/physical-simulation/admitPhysicalSimulation";
import { admitPhysicalSimulationInput } from "../internal/physical-simulation/admitPhysicalSimulationInput";
import { admitPhysicalTargets } from "../internal/physical-simulation/admitPhysicalTargets";
import { bindPhysicalWorld } from "../internal/physical-simulation/bindPhysicalWorld";
import { computePhysicalSimulation } from "../internal/physical-simulation/computePhysicalSimulation";
import { hasPhysicalHandoff } from "../internal/physical-simulation/hasPhysicalHandoff";
import { prepareProjectPhysicalTargets } from "../internal/physical-simulation/prepareProjectPhysicalTargets";
import { prepareReadPhysicalFrame } from "../internal/physical-simulation/prepareReadPhysicalFrame";
import { prepareReadPhysicalScene } from "../internal/physical-simulation/prepareReadPhysicalScene";
import { prepareSeedPhysicalChainTarget } from "../internal/physical-simulation/prepareSeedPhysicalChainTarget";
import { prepareTrackPhysicalWorld } from "../internal/physical-simulation/prepareTrackPhysicalWorld";
import {
  resolvePhysicalPerformanceMode,
} from "../internal/physical-simulation/resolvePhysicalPerformanceMode";
import { yieldPhysicalSimulation } from "../internal/physical-simulation/yieldPhysicalSimulation";
import { AutoMovieEnginePhysicalTracking } from "./AutoMovieEnginePhysicalTracking";
import type { AutoMovieEngineXpbdWorld } from "./AutoMovieEngineXpbdWorld";
import type {
  IAutoMovieEnginePhysicalBinding,
} from "./IAutoMovieEnginePhysicalBinding";
import type { IAutoMovieEnginePhysicalSimulationCheckpointCapture } from "./IAutoMovieEnginePhysicalSimulationCheckpointCapture";

/**
 * Precompute fixed-step physics, then replay by time. Inputs are sampled bytes,
 * not callbacks hidden behind a cache key. The run steps its own in-house
 * extended position-based dynamics world, which lives only for the run. A late
 * edit reuses a checkpoint only after every earlier input matches; changed
 * geometry, solver settings or modes require a complete restart.
 */
export class AutoMovieEnginePhysicalSimulation {
  /**
   * Admit one body's declared controller policy independently of its sampled
   * target population.
   */
  public static admitBody(
    input: IAutoMoviePhysicalSimulationInput.IInput,
    body: IAutoMoviePhysicalSimulationInput.IBody,
  ): IAutoMovieResult<null, IAutoMoviePhysicalSimulationError> {
    return admitPhysicalBody(input, body);
  }

  /**
   * Admit complete populations, floor dimensions and work budgets before
   * identity or world allocation.
   */
  public static admit(
    input: IAutoMoviePhysicalSimulationInput.IInput,
  ): IAutoMovieResult<null, IAutoMoviePhysicalSimulationError> {
    return admitPhysicalSimulation(input);
  }

  /**
   * Admit every sampled ownership, effort and world pose before target fitting
   * or native allocation.
   */
  public static admitTargets(
    input: IAutoMoviePhysicalSimulationInput.IInput,
    body: IAutoMoviePhysicalSimulationInput.IBody,
  ): IAutoMovieResult<null, IAutoMoviePhysicalSimulationError> {
    return admitPhysicalTargets(input, body);
  }

  /**
   * Prepare a bound world to reject an obstructed C1 return, read at a tick and
   * its phase before advancing native bodies. This checks
   * the complete next kinematic articulation against current dynamic receivers,
   * the floor, admitted self pairs and fixed pivots. It is a discrete path
   * admission, not a continuous collision or dynamically feasible control
   * certificate.
   */
  public static prepareCheckReturnPath(
    input: IAutoMoviePhysicalSimulationInput.IInput,
    bound: IAutoMovieEnginePhysicalBinding,
  ): ReturnType<typeof prepareCheckPhysicalReturnPath> {
    return prepareCheckPhysicalReturnPath(input, bound);
  }

  /**
   * Create the world's bodies, colliders and joints for every admitted body, or
   * reconnect a restored world's in creation order. A segment is dynamic when
   * its first target selects it, kinematic otherwise; it carries the profile's
   * mass properties. A compliant material's shape is a sensor with a solid
   * inner core eroded by its maximum compression. The floor is a stationary
   * kinematic box with friction 0.7.
   */
  public static bindWorld(
    world: AutoMovieEngineXpbdWorld,
    input: IAutoMoviePhysicalSimulationInput.IInput,
    restored: boolean,
  ): IAutoMovieEnginePhysicalBinding {
    return bindPhysicalWorld(world, input, restored);
  }

  /**
   * Keep, after one completed fixed step, everything a later edit resumes from
   * (`restorePhysicalSimulationCheckpoint` reads it back): the native world's
   * snapshot, the controller's contact and target state and the balance
   * controller's recovery state, each under the step in the cache.
   *
   * The contact ledger itself is not copied: the controller record keeps its
   * length and, for each episode still open, its metadata and the count of its
   * samples so far, so samples the episode gains later never reach a resumed
   * run. Plans, handoffs and recovery state are cloned, so later steps cannot
   * change them; the sets and lists are copied into new arrays.
   *
   * @param input The run's cache, written; its world and binding after the
   *   step; the open contact episodes, read; and the completed step.
   */
  public static captureCheckpoint(
    input: IAutoMovieEnginePhysicalSimulationCheckpointCapture,
  ): void {
    capturePhysicalSimulationCheckpoint(input);
  }

  /**
   * An unchanged prefix is established from actual data, never from an
   * edit-time assertion.
   */
  public static checkpoint(
    input: IAutoMoviePhysicalSimulationInput.IInput,
    previous?: IAutoMoviePhysicalSimulation,
  ): number {
    return checkpointPhysicalSimulation(input, previous);
  }

  /**
   * Prepare a whole articulated body, read for its fit to one endpoint goal
   * while a support segment stays held, turning only about its contact.
   *
   * The tree is held from the support ({@link rerootPhysicalProfile}), and a
   * virtual base hinges onto it at the contact point about the contact normal
   * within the declared turn, so the old root (a pelvis) rotates, tilts and
   * translates through the support chain's own joints while the reaching chain
   * reaches. Every coordinate stays inside its own declared ROM, the contact
   * point never moves, and the bounded articulation solver
   * ({@link AutoMovieEnginePhysics.prepareSolvePhysicalArticulationTargets}) accepts only residual decreases.
   * The residual is the goal point's world error in metres and, when an
   * approach is declared, the weighted difference between the endpoint's local
   * direction carried to world and the approach direction.
   *
   * @param fixed The body's profile, chain and support, and the solve's budget.
   * @returns A reader of the world poses of every original segment, and the
   *   residual report, from the targets, the goal and the contact.
   */
  public static prepareFitWholeBodyTarget(
    fixed: Parameters<typeof prepareFitPhysicalWholeBodyTarget>[0],
  ): ReturnType<typeof prepareFitPhysicalWholeBodyTarget> {
    return prepareFitPhysicalWholeBodyTarget(fixed);
  }

  /**
   * Inspect run-owned transitions by segment.
   */
  public static hasHandoff(
    transitions:
      | readonly (IAutoMoviePhysicalHandoff | undefined)[]
      | undefined,
  ): boolean {
    return hasPhysicalHandoff(transitions);
  }

  /**
   * Relationship fitting must own a real contiguous path with at least one
   * articulated joint.
   */
  public static isActuatorChain(
    profile: IAutoMoviePhysicalProfile,
    chain: readonly string[],
    source: string,
  ): boolean {
    return isPhysicalActuatorChain(profile, chain, source);
  }

  /**
   * Hash every admitted sampled value without retaining one film-sized JSON
   * string.
   */
  public static inputDigest(
    input: IAutoMoviePhysicalSimulationInput.IInput,
  ): string {
    return physicalInputDigest(input);
  }

  /**
   * Compile one interval's motion coefficients. Scalar checks retain direct
   * callers' mutable-transform semantics; returned vectors are independently
   * owned.
   */
  public static prepareTargetSampler(
    before: IAutoMovieRigidTransform,
    after: IAutoMovieRigidTransform,
    rate: number,
  ): (ratio: number) => IAutoMovieSamplePhysicalTarget.IResult {
    return preparePhysicalTargetSampler(before, after, rate);
  }

  /**
   * Prepare a profile to convert authored placements into its declared
   * fixed-pivot physical tree. Preserve root placement and requested parent-relative rotations, project
   * every native angular coordinate, then reconstruct coincident anchors in
   * parent order. Report the largest translation and angular adjustment so an
   * author can detect a physical approximation that changes the intended pose.
   * This operates on motor goals only, never on a simulated or displayed
   * frame.
   */
  public static prepareProjectTargets(
    profile: IAutoMoviePhysicalProfile,
  ): (
    authored: Readonly<Record<string, IAutoMovieRigidTransform>>,
  ) => IAutoMovieResult<IAutoMovieProjectPhysicalTargets.IResult, IAutoMoviePhysicalSimulationError, IAutoMovieProjectPhysicalTargets.IResult | null> {
    return prepareProjectPhysicalTargets(profile);
  }

  /**
   * Prepare a bound world for copies of its display state, without retaining
   * solver bodies or changing solver order.
   */
  public static prepareReadFrame(
    bound: IAutoMovieEnginePhysicalBinding,
  ): (t: number) => IAutoMoviePhysicalFrame {
    return prepareReadPhysicalFrame(bound);
  }

  /**
   * Prepare a bound world for one simultaneous native scene per controller tick.
   * A later ownership write refreshes only its body's changed transforms, the
   * body given by its place in the input, preserving snapshots already retained
   * by fitted plans.
   */
  public static prepareReadScene(
    bound: IAutoMovieEnginePhysicalBinding,
  ): ReturnType<typeof prepareReadPhysicalScene> {
    return prepareReadPhysicalScene(bound);
  }

  /**
   * Resolve an explicit scene policy and optional body override without
   * content-name defaults.
   */
  public static resolvePerformanceMode(
    scene: IAutoMoviePerformanceMode,
    body?: IAutoMoviePerformanceMode,
  ): IAutoMovieResult<IAutoMoviePerformanceMode, IAutoMoviePhysicalSimulationError, null> {
    return resolvePhysicalPerformanceMode(scene, body);
  }

  /**
   * Restore the complete solver and causal prefix selected by sampled-input
   * equivalence.
   *
   * The caller selects an equivalent completed cached interval and supplies
   * empty destination collections. Frames and completed receipts remain
   * borrowed; snapshot bytes, controller state and diagnostics are copied. A
   * copy failure leaves a partial destination that the failed run must discard,
   * but builds no world. A successful return hands the caller its world.
   */
  public static restoreCheckpoint(
    input: IAutoMoviePhysicalSimulationInput.IInput,
    previous: IAutoMoviePhysicalSimulation | undefined,
    cache: IAutoMoviePhysicsCache,
    start: number,
    diagnostics: IAutoMoviePhysicalSimulationInput.IDiagnostic[],
  ): AutoMovieEngineXpbdWorld {
    return restorePhysicalSimulationCheckpoint(
      input,
      previous,
      cache,
      start,
      diagnostics,
    );
  }

  /**
   * Prepare a body for its authored goals, read at a target's interval and then
   * at a second of it, reusing admitted interval coefficients while retaining
   * the original authored interpolation clock and rate arithmetic.
   */
  public static prepareSampleAuthoredTargets(
    body: IAutoMoviePhysicalSimulationInput.IBody,
    rate: number,
  ): (
    target: IAutoMoviePhysicalSimulationInput.ITarget,
    step: number,
  ) => (t: number) => Record<string, IAutoMovieSamplePhysicalTarget.IResult> {
    return prepareSamplePhysicalAuthoredTargets(body, rate);
  }

  /**
   * Prepare the last causal native authority change of a segment, read at any
   * time. Live caches and solver-free archives share this exact arbitrary-time
   * selection; no authored clock reconstructs contact activation or return
   * completion.
   */
  public static prepareSampleOwnership(
    events: readonly IAutoMoviePhysicalOwnershipEvent[],
    duration: number,
  ): (
    body: string,
    bone: string,
  ) => (t: number) => IAutoMoviePhysicalOwnershipEvent["kind"] {
    return prepareSamplePhysicalOwnership(events, duration);
  }

  /**
   * Prepare a chain for the seed of its straight singularity with the shared
   * triangle solver, through bounded coordinates only.
   */
  public static prepareSeedChainTarget(
    fixed: Parameters<typeof prepareSeedPhysicalChainTarget>[0],
  ): ReturnType<typeof prepareSeedPhysicalChainTarget> {
    return prepareSeedPhysicalChainTarget(fixed);
  }

  /**
   * Prepare a bound world for bounded PD forces and equal-opposite joint torques
   * before the fixed step, read at a step and then at its substeps.
   */
  public static prepareTrackWorld(
    world: AutoMovieEngineXpbdWorld,
    input: IAutoMoviePhysicalSimulationInput.IInput,
    bound: IAutoMovieEnginePhysicalBinding,
  ): ReturnType<typeof prepareTrackPhysicalWorld> {
    return prepareTrackPhysicalWorld(world, input, bound);
  }

  /**
   * Observe completed work and cooperatively release the host at the declared
   * interval.
   */
  public static yield(
    step: number,
    total: number,
    yieldEvery: number,
    signal?: AbortSignal,
    progress?: (completed: number, count: number) => void,
  ): Promise<void> {
    return yieldPhysicalSimulation(step, total, yieldEvery, signal, progress);
  }

  /*
   * Own the immutable input snapshot needed to verify checkpoint equivalence.
   */
  private constructor(
    /*
     * Owned sampled inputs establishing checkpoint equivalence.
     */
    public readonly input: IAutoMoviePhysicalSimulationInput.IInput,
    /*
     * Complete replay state.
     */
    public readonly cache: IAutoMoviePhysicsCache,
    /*
     * Fixed steps performed by this run.
     */
    public readonly recomputedSteps: number,
    /*
     * Pre-solve PD demands exceeding the enforced motor torque cap.
     */
    public readonly tracking: IAutoMoviePhysicalSimulationInput.IDiagnostic[],
    /*
     * Converged coupled-group target fits by output step and group id; omitted
     * when no target declares a group.
     */
    public readonly coupledTargetFits?: IAutoMoviePhysicalCoupledTargetFit.ISeries,
  ) {
    // The completed run owns the frozen forecasts exposed by tracking.
    for (const entry of tracking) {
      Object.freeze(entry.saturated);
      Object.freeze(entry);
    }
    Object.freeze(tracking);
    this.trackingAt = AutoMovieEnginePhysicalTracking.prepareSample(
      input,
      cache,
      tracking,
    );
  }

  /**
   * Measure authored-relative joint errors at local film seconds.
   *
   * Errors are shortest relative-rotation distances in radians. Saturation
   * lists are the last completed step's pre-solve torque-cap forecasts, not
   * measured motor impulses. Invalid time is rejected by cache.at.
   */
  public readonly trackingAt: (
    t: number,
  ) => IAutoMoviePhysicalSimulationInput.IDiagnostic[];

  /**
   * Admit an owned snapshot and identify its complete sampled input.
   *
   * Clones the input, supplies the same defaults as compute and rejects invalid
   * physical settings/targets before hashing. The digest includes cache policy
   * and solver-version identity; this path builds no solver world.
   */
  public static identity(
    input: IAutoMoviePhysicalSimulationInput.IInput,
  ): IAutoMovieResult<string, IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError, null> {
    const admitted = admitPhysicalSimulationInput(input);
    if (!admitted.success) return admitted;
    return { success: true, value: physicalInputDigest(admitted.value.owned) };
  }

  /**
   * Admit authored contact and fall promises before evaluating outcome
   * promises.
   */
  public static admitOutcomes(
    input: IAutoMovieAuditPhysicalOutcomes.IInput,
  ): void {
    admitPhysicalOutcomes(input);
  }

  /** Audit authored outcomes against supplied contact and fall observations. */
  public static auditOutcomes(
    input: IAutoMovieAuditPhysicalOutcomes.IInput,
  ): IAutoMovieAuditPhysicalOutcomes.IFinding[] {
    return auditPhysicalOutcomes(input);
  }

  /**
   * Compute or resume a complete film from an admitted input snapshot.
   *
   * An equal full identity returns previous unchanged. Otherwise a compatible
   * unchanged prefix can resume from a solver/controller/balance checkpoint;
   * fully kinematic inputs generate frames without a dynamics world. Progress
   * reports completed intervals synchronously. Cancellation and structural
   * errors reject. Each declared
   * coupled group fits its members against one snapshot. The result keeps every
   * converged report, and a resumed run keeps the reports of its reused prefix.
   * A failed group returns its located finding and the completed frames
   * available before the failed interval.
   */
  public static async compute(
    input: IAutoMoviePhysicalSimulationInput.IInput,
    previous?: IAutoMoviePhysicalSimulation,
    signal?: AbortSignal,
    progress?: (completed: number, total: number) => void,
  ): Promise<IAutoMovieResult<
    IAutoMoviePhysicalSimulation,
    IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError,
    IAutoMoviePhysicalSimulation.IPrefix | null
  >> {
    return computePhysicalSimulation(
      input,
      previous,
      signal,
      progress,
      (owned, cache, recomputedSteps, tracking, coupledTargetFits) =>
        new AutoMovieEnginePhysicalSimulation(
          owned,
          cache,
          recomputedSteps,
          tracking,
          coupledTargetFits,
        ),
      (run: IAutoMoviePhysicalSimulation): boolean =>
        run instanceof AutoMovieEnginePhysicalSimulation,
    );
  }
}
