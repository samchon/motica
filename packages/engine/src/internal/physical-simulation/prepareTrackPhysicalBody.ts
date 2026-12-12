import type {
  IAutoMovieCollectPhysicalSupports,
  IAutoMovieContactReceipt,
  IAutoMovieFootfallPattern,
  IAutoMoviePhysicalGravityTorques,
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalRecoveryState,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieSamplePhysicalTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEnginePhysicalBalance } from "../../physics/AutoMovieEnginePhysicalBalance";
import type { AutoMovieEnginePhysicalBalanceTypes } from "../../physics/AutoMovieEnginePhysicalBalanceTypes";
import type { AutoMovieEnginePhysicalRootTracking } from "../../physics/AutoMovieEnginePhysicalRootTracking";
import type { AutoMovieEnginePhysicalSpanPose } from "../../physics/AutoMovieEnginePhysicalSpanPose";
import type { AutoMovieEnginePhysicalSupportCollector } from "../../physics/AutoMovieEnginePhysicalSupportCollector";
import type { AutoMovieEnginePhysicalSupportTracking } from "../../physics/AutoMovieEnginePhysicalSupportTracking";
import type { AutoMovieEnginePhysicalWorldBalanceTracking } from "../../physics/AutoMovieEnginePhysicalWorldBalanceTracking";
import type { AutoMovieEnginePhysicalWorldJointTracking } from "../../physics/AutoMovieEnginePhysicalWorldJointTracking";
import type { AutoMovieEnginePhysics } from "../../physics/AutoMovieEnginePhysics";
import type { AutoMovieEngineXpbdBody } from "../../physics/AutoMovieEngineXpbdBody";
import type { AutoMovieEngineXpbdWorld } from "../../physics/AutoMovieEngineXpbdWorld";
import type { IAutoMovieEnginePhysicalBinding } from "../../physics/IAutoMovieEnginePhysicalBinding";
import { createPhysicalIcpController } from "../icp-controller/createPhysicalIcpController";
import { prepareSamplePhysicalAuthoredTargets } from "../physical-contact-targets/prepareSamplePhysicalAuthoredTargets";
import type { IPhysicalContactTrackingBody } from "../physical-contact-tracking/IPhysicalContactTrackingBody";
import type { prepareTrackPhysicalCoupledTargets } from "../physical-contact-tracking/prepareTrackPhysicalCoupledTargets";
import { preparePhysicalGravityTorques } from "../physical-joint-actuation/preparePhysicalGravityTorques";
import { copyPhysicalTarget } from "../physical-joint-targets/copyPhysicalTarget";
import { prepareAdvancePhysicalOwnership } from "../physical-ownership/prepareAdvancePhysicalOwnership";
import { physicalRecoveryLifted } from "../physical-recovery-steps/physicalRecoveryLifted";
import { physicalRecoveryRequested } from "../physical-recovery-steps/physicalRecoveryRequested";
import { preparePhysicalRootTracking } from "../physical-root-tracking/preparePhysicalRootTracking";
import { preparePhysicalBodyWithdrawn } from "../physical-settling/preparePhysicalBodyWithdrawn";
import { preparePhysicalSupportPoint } from "../physical-shape-reads/preparePhysicalSupportPoint";
import { PHYSICAL_SPAN_POSE_KINEMATIC } from "../physical-span/PHYSICAL_SPAN_POSE_KINEMATIC";
import { preparePhysicalSpanPose } from "../physical-span/preparePhysicalSpanPose";
import { preparePhysicalSpanPoseHand } from "../physical-span/preparePhysicalSpanPoseHand";
import { preparePhysicalSpanPosePlay } from "../physical-span/preparePhysicalSpanPosePlay";
import { preparePhysicalSupportTracking } from "../physical-support-tracking/preparePhysicalSupportTracking";
import { preparePhysicalSupportCollectorCollect } from "../physical-support/preparePhysicalSupportCollectorCollect";
import { prepareTrackPhysicalBalanceTargets } from "../physical-target-tracking/prepareTrackPhysicalBalanceTargets";
import { prepareTrackPhysicalContactTargets } from "../physical-target-tracking/prepareTrackPhysicalContactTargets";
import { prepareTrackPhysicalRootSupportTargets } from "../physical-target-tracking/prepareTrackPhysicalRootSupportTargets";
import { physicalTrackingWithdrawn } from "../physical-tracking/physicalTrackingWithdrawn";
import { preparePhysicalTrackingRelease } from "../physical-tracking/preparePhysicalTrackingRelease";
import { preparePhysicalWorldBalanceTracking } from "../physical-world-balance-tracking/preparePhysicalWorldBalanceTracking";
import { preparePhysicalWorldJointTracking } from "../physical-world-joint-tracking/preparePhysicalWorldJointTracking";
import { add as addVector3 } from "../vectors/vector3/add";
import { scale as scaleVector3 } from "../vectors/vector3/scale";
import { subtract as subtractVector3 } from "../vectors/vector3/subtract";
import type { IPhysicalBodyCenterPoint } from "./IPhysicalBodyCenterPoint";
import type { IPhysicalBodyPoint } from "./IPhysicalBodyPoint";
import type { PhysicalBodyTrack } from "./PhysicalBodyTrack";
import { TRACK_PHYSICAL_WORLD_NO_POSTURE } from "./TRACK_PHYSICAL_WORLD_NO_POSTURE";
import type { TrackPhysicalWorldPhysicalScene } from "./TrackPhysicalWorldPhysicalScene";
import type { TrackPhysicalWorldSupportReceipts } from "./TrackPhysicalWorldSupportReceipts";
import { hasPhysicalHandoff } from "./hasPhysicalHandoff";
import { preparePlantedPoses } from "./preparePlantedPoses";
import type { prepareReadPhysicalScene } from "./prepareReadPhysicalScene";

/**
 * Prepare the tracker of one body, given its position in the input.
 */
export function prepareTrackPhysicalBody(
  world: AutoMovieEngineXpbdWorld,
  input: IAutoMoviePhysicalSimulationInput.IInput,
  bound: IAutoMovieEnginePhysicalBinding,
  preparedBody: IPhysicalContactTrackingBody,
  readScene: ReturnType<typeof prepareReadPhysicalScene>,
  trackCoupled: ReturnType<typeof prepareTrackPhysicalCoupledTargets> | undefined,
  supportReceipts: TrackPhysicalWorldSupportReceipts | undefined,
): (step: number) => PhysicalBodyTrack {
  const { body, index: at, sample: sampleTarget } = preparedBody;
  const withdrawn: (
    target: IAutoMoviePhysicalSimulationInput.ITarget,
  ) => boolean = preparePhysicalBodyWithdrawn(body, at, bound);
  const prepareAuthored: ReturnType<
    typeof prepareSamplePhysicalAuthoredTargets
  > = prepareSamplePhysicalAuthoredTargets(body, input.rate);
  const dt: number = world.timestep;
  const nativeRate: number = input.rate * input.substeps!;
  const rootAt: number = bound.order[at]![0]!;
  const root: IAutoMoviePhysicalSegment = body.profile.segments[rootAt]!;
  const base: AutoMovieEngineXpbdBody = bound.segments[at]![rootAt]!;
  const gravityVector: IAutoMovieVector3 = scaleVector3(
    input.gravity,
    body.mode.kind === "exaggerated" ? body.mode.gravity : 1,
  );
  const limbs: IAutoMovieFootfallPattern["limbs"] =
    body.balance?.pattern.limbs ?? [];
  const plantedLimbs: IPhysicalBodyPoint[] = limbs.map(
    (limb: IAutoMovieFootfallPattern.ILimb): IPhysicalBodyPoint => ({
      bone: limb.bone,
      point: preparePhysicalSupportPoint(limb.localPoint),
    }),
  );
  const centers: IPhysicalBodyCenterPoint[] = body.profile.segments.map(
    (segment: IAutoMoviePhysicalSegment): IPhysicalBodyCenterPoint => ({
      bone: segment.bone,
      point: preparePhysicalSupportPoint(segment.centerOfMass),
      share: segment.mass / body.profile.mass,
    }),
  );
  const segments: readonly AutoMovieEngineXpbdBody[] = bound.segments[at]!;
  // Whether the support tracking reads the balance's own supports.
  const shared: boolean =
    body.supportTracking !== undefined &&
    body.supportTracking.pattern === body.balance?.pattern;
  const plantedPoses: (
    authored: Readonly<Record<string, IAutoMovieSamplePhysicalTarget.IResult>>,
    state: IAutoMoviePhysicalRecoveryState | undefined,
  ) => Record<string, IAutoMovieRigidTransform> = preparePlantedPoses(body);
  function prepareSupports(
    pattern: IAutoMovieFootfallPattern,
  ): ReturnType<typeof AutoMovieEnginePhysicalSupportCollector.prepareCollect> {
    return preparePhysicalSupportCollectorCollect({
      world,
      body: body.id,
      profile: body.profile,
      pattern,
      segments,
      colliders: bound.colliders,
      dt,
    });
  }
  const balanceSupportsAt: ReturnType<typeof prepareSupports> | undefined = body.balance
    ? prepareSupports(body.balance.pattern)
    : undefined;
  const endpointSupportsAt: ReturnType<typeof prepareSupports> | undefined = body.supportTracking && !shared
    ? prepareSupports(body.supportTracking.pattern)
    : undefined;
  const release: () => void =
    preparePhysicalTrackingRelease(world, body, bound);
  const play: ReturnType<typeof AutoMovieEnginePhysicalSpanPose.preparePlay> =
    preparePhysicalSpanPosePlay(bound, body);
  const hand: ReturnType<typeof AutoMovieEnginePhysicalSpanPose.prepareHand> =
    preparePhysicalSpanPoseHand(bound, body);
  const spanPose: ReturnType<typeof AutoMovieEnginePhysicalSpanPose.preparePose> =
    preparePhysicalSpanPose(body);
  const trackContacts: ReturnType<
    typeof AutoMovieEnginePhysics.prepareTrackPhysicalContactTargets
  > = prepareTrackPhysicalContactTargets(
    input,
    preparedBody,
    bound,
    readScene,
    trackCoupled,
  );
  const advanceOwnership: ReturnType<
    typeof AutoMovieEnginePhysics.prepareAdvancePhysicalOwnership
  > = prepareAdvancePhysicalOwnership({
    body,
    bound,
    nativeRate,
  });
  const prepareBalance: ReturnType<
    typeof AutoMovieEnginePhysicalWorldBalanceTracking.prepareTrack
  > = preparePhysicalWorldBalanceTracking({
    world,
    input,
    bound,
    body,
    at,
    dt,
  });
  const trackBalanceTargets: ReturnType<
    typeof AutoMovieEnginePhysics.prepareTrackPhysicalBalanceTargets
  > | undefined = body.balance
    ? prepareTrackPhysicalBalanceTargets({
        settings: input,
        body,
        bound,
        root,
      })
    : undefined;
  const gravityTorques: ReturnType<
    typeof AutoMovieEnginePhysics.preparePhysicalGravityTorques
  > | undefined = body.compensateGravity
    ? preparePhysicalGravityTorques(
        body.profile,
        bound.gravityOrder[at]!,
        bound.links[at]!,
        gravityVector,
      )
    : undefined;
  const trackSupports: ReturnType<
    typeof AutoMovieEnginePhysicalSupportTracking.prepareTrack
  > = preparePhysicalSupportTracking({
    body,
    segments,
    dt,
    floor: input.floor,
    tolerance: input.contactTolerance!,
  });
  const trackRoot: ReturnType<
    typeof AutoMovieEnginePhysicalRootTracking.prepareTrack
  > = preparePhysicalRootTracking({
    settings: input,
    body,
    bound,
    base,
    dt,
  });
  const trackRootSupports: ReturnType<
    typeof AutoMovieEnginePhysics.prepareTrackPhysicalRootSupportTargets
  > = prepareTrackPhysicalRootSupportTargets(
    { body, bound, rate: input.rate, nativeRate },
    root.bone,
  );
  const trackJoints: ReturnType<
    typeof AutoMovieEnginePhysicalWorldJointTracking.prepareTrack
  > = preparePhysicalWorldJointTracking({
    world,
    input,
    bound,
    body,
  });
  const impulseSteps = new Set<number>();
  for (const impulse of input.impulses)
    if (impulse.body === body.id) impulseSteps.add(impulse.step);
  const empty: IAutoMovieResult.ISuccess<undefined, IAutoMoviePhysicalCoupledTargetError> =
    { success: true, value: undefined };
  function observed(value: TrackPhysicalWorldPhysicalScene | undefined): IAutoMovieResult.ISuccess<TrackPhysicalWorldPhysicalScene | undefined, IAutoMoviePhysicalCoupledTargetError> {
    return value === undefined ? empty : { success: true, value };
  }
  return (step: number): PhysicalBodyTrack => {
    const pushed = impulseSteps.has(step);
    const declared: IAutoMoviePhysicalSimulationInput.ITarget =
      body.targets[step]!;
    const authoredAt: (
      t: number,
    ) => Record<string, IAutoMovieSamplePhysicalTarget.IResult> =
      prepareAuthored(declared, step);
    const assessBalance = prepareBalance(authoredAt);
    return (
    diagnostics: IAutoMoviePhysicalSimulationInput.IDiagnostic[],
    recovery: Record<string, IAutoMoviePhysicalRecoveryState>,
    contacts: readonly IAutoMovieContactReceipt[],
    t: number,
    before: TrackPhysicalWorldPhysicalScene | undefined,
  ): ReturnType<PhysicalBodyTrack> => {
      const released: boolean = bound.contactReleased[at] === true;
      const sampled = sampleTarget(declared, contacts, t, released);
      if (sampled.released && !released) {
        bound.contactReleased[at] = true;
        bound.contactReleaseOrder.push(at);
      }

    // A biped's prepared disturbance response plays between its branch
    // points: the body is authored from it, every segment kinematic
    // (`preparePhysicalDisturbanceSpan`, `AutoMovieEnginePhysicalSpanPose`).
      const played:
      | AutoMovieEnginePhysicalBalanceTypes.IPrepareDisturbanceSpanSample
      | undefined =
      body.mode.kind === "kinematic" ? undefined : play(recovery[body.id], t);
      const target: IAutoMoviePhysicalSimulationInput.ITarget = played
        ? {
            ...sampled.target,
            dynamicSegments: PHYSICAL_SPAN_POSE_KINEMATIC,
          }
        : sampled.target;
    // Fully dynamic withdrawal has no authored pose authority. Retain native
    // contacts, passive constraints and force cleanup without rebuilding goals.
      if (withdrawn(target)) {
        if (bound.released[at] !== true) release();
        return observed(before);
      }
      const authoredGoals: Record<
      string,
      IAutoMovieSamplePhysicalTarget.IResult
    > = authoredAt(t);
      if (!played) hand(recovery[body.id], authoredGoals, t);
      const earlyFit: boolean =
      body.mode.kind === "kinematic" ||
      target.dynamicSegments !== undefined ||
      hasPhysicalHandoff(bound.handoffs[at]);
      const span = played ? spanPose(authoredGoals, played) : undefined;
      if (span?.success === false) return located(span);
      let goals: typeof authoredGoals = span?.value ?? { ...authoredGoals };
    // The root's intent, an owned copy of its authored goal: the trackers
    // write into it.
      const intent: IAutoMovieSamplePhysicalTarget.IResult =
      authoredGoals[root.bone]!;
      const rootIntent: IAutoMovieSamplePhysicalTarget.IResult = {
        ...intent,
        pose: {
          ...intent.pose,
          position: { ...intent.pose.position },
          rotation: { ...intent.pose.rotation },
        },
        velocity: { ...intent.velocity },
        angularVelocity: { ...intent.angularVelocity },
      };
      let fitted: TrackPhysicalWorldPhysicalScene | undefined = before;
      if (earlyFit) {
        const contact = trackContacts(
          target,
          step,
          t,
          recovery[body.id]?.revision ?? 0,
          before,
          recovery[body.id],
          { contacts, recovery },
        );
        if (!contact.success) return { ...contact, value: null };
        const tracked = contact.value;
        if (tracked.planned) bound.contactTargets[at] = tracked.planned;
        Object.assign(goals, tracked.goals);
        fitted = tracked.scene;
      }
      const owned = advanceOwnership({
        target,
        goals,
        tick: Math.round(t * input.rate * input.substeps!),
      });
      const dynamic: string[] = owned.selected;
      goals = owned.goals;
      bound.dynamic[at] = dynamic;
      bound.handoffs[at] = owned.transitions;
      bound.ownership.push(...owned.ownership);
      const rootDynamic: boolean = dynamic.includes(root.bone);
      const scene: TrackPhysicalWorldPhysicalScene | undefined = fitted
        ? readScene(fitted, at)
        : fitted;
      for (const rigid of segments) {
        rigid.resetForces();
        rigid.resetTorques();
      }
      if (body.mode.kind === "kinematic") return observed(scene);
      if (!dynamic.length) {
      // Authored ownership is not withdrawal: clear the release while leaving
      // kinematic velocity and handoff authority intact.
        bound.released[at] = false;
        return observed(scene);
      }
      if (physicalTrackingWithdrawn(target)) {
        release();
        return observed(scene);
      }
      let actuation: (IAutoMovieVector3 | undefined)[] | undefined =
      body.actuation === "internal"
        ? body.profile.joints.map((): undefined => undefined)
        : undefined;
      const supported: boolean =
      (actuation !== undefined || body.balance !== undefined) && rootDynamic;
      const recent: readonly IAutoMovieContactReceipt[] =
      supported && (balanceSupportsAt !== undefined || endpointSupportsAt !== undefined)
        ? (supportReceipts?.(body.id, t) ?? contacts)
        : contacts;
      const balanceSupports: IAutoMovieCollectPhysicalSupports.ISupport[] =
      supported ? (balanceSupportsAt?.(recent, t) ?? []) : [];
      const endpointSupports: IAutoMovieCollectPhysicalSupports.ISupport[] =
      body.supportTracking
        ? shared
          ? balanceSupports
          : supported
            ? endpointSupportsAt!(recent, t)
            : []
        : [];
      const supports: IAutoMovieCollectPhysicalSupports.ISupport[] =
      body.supportTracking ? endpointSupports : balanceSupports;

      const assessment: AutoMovieEnginePhysicalBalance.IAdvanceResult | undefined =
      assessBalance({
        state: recovery[body.id],
        contacts,
        t,
        target,
        authoredGoals,
        rootDynamic,
        actuation,
        balanceSupports,
      });
      if (assessment) {
        recovery[body.id] = assessment.state;
        actuation = assessment.actuation ?? actuation;
      }
      const balance: number = assessment?.rootStrength ?? 1;
      const effort: IAutoMoviePhysicalSimulationInput.ITarget = {
        ...target,
        strength: target.strength * balance,
      };
      if (physicalTrackingWithdrawn(effort)) {
        release();
        return observed(scene);
      }
      bound.released[at] = false;
      const endpointGoals: typeof goals = { ...authoredGoals };
      for (const limb of plantedLimbs) {
        const point: IAutoMovieVector3 | undefined = assessment?.goals[limb.bone];
        if (point) {
          endpointGoals[limb.bone] = copyPhysicalTarget(
          endpointGoals[limb.bone]!,
        );
          endpointGoals[limb.bone]!.pose.position = addVector3(
          endpointGoals[limb.bone]!.pose.position,
          subtractVector3(
            point,
            limb.point(endpointGoals[limb.bone]!.pose),
          ),
        );
        }
      }
      if (assessment?.state.rootOffset)
      rootIntent.pose.position = addVector3(
        rootIntent.pose.position,
        assessment.state.rootOffset,
      );
      if (assessment?.state.rootOffset)
      for (const [bone, goal] of Object.entries(goals)) {
        goals[bone] = copyPhysicalTarget(goal);
        goals[bone]!.pose.position = addVector3(
          goal.pose.position,
          assessment.state.rootOffset,
        );
      }
      if (assessment && trackBalanceTargets) {
        const lifted = physicalRecoveryLifted(assessment.state);
        const lowering = trackBalanceTargets({
          step,
          seconds: t,
          target: effort,
          planted: balanceSupports
            .filter(
              (support: (typeof supports)[number]): boolean =>
                !lifted.includes(support.bone),
            )
            .map((support: (typeof supports)[number]): string => support.bone),
          state: assessment.state,
          ...(assessment.swing ? { path: assessment.swing } : {}),
        });
        if (!lowering.success) return located(lowering);
        bound.planned[at] = lowering.value.planned;
        Object.assign(goals, lowering.value.goals);
        rootIntent.pose.position.y -= lowering.value.rootDrop;
        rootIntent.velocity.y -= lowering.value.rootDropVelocity;
      }
      const gravity: IAutoMoviePhysicalGravityTorques.IResult =
      gravityTorques?.(segments) ?? { joints: [], root: { x: 0, y: 0, z: 0 } };
      trackSupports({
        target: effort,
        goals: endpointGoals,
        recoveryBones: physicalRecoveryLifted(recovery[body.id]),
        actuation,
        constrained: endpointSupports.map(
          (support: (typeof endpointSupports)[number]): string => support.bone,
        ),
        dynamic,
      });
    // The controllers' states begin with the body's first assessment.
      if (assessment && assessment.state.pressure === undefined)
      assessment.state.pressure = {
        bias: { x: 0, z: 0 },
        acceleration: { x: 0, z: 0 },
      };
      if (assessment && assessment.state.icp === undefined)
      assessment.state.icp = {
        ...createPhysicalIcpController(),
        key: "",
      };
      const rooted: AutoMovieEnginePhysicalRootTracking.IResult =
      trackRoot({
        goals,
        rootDynamic,
        rootIntent,
        target: effort,
        rootShift: assessment?.rootShift,
        landed: !!assessment?.state.landings?.length,
        planted: plantedPoses(authoredGoals, assessment?.state),
        seating: assessment?.state.seating,
        ...(assessment
          ? {
              integral: assessment.state.pressure!,
            }
          : {}),
        // A balancing body, whatever its contacts, balances by IHMC's
        // capture-point feedback controller on their hull, its state kept with
        // the recovery's (`AutoMovieEnginePhysicalBipedPressure`).
        ...(assessment
          ? {
              icp: assessment.state.icp!,
            }
          : {}),
        ...(assessment?.state.desired
          ? { desired: assessment.state.desired }
          : {}),
        ...(assessment?.state.omega !== undefined
          ? { omega: assessment.state.omega }
          : {}),
        pushed,
        center: addVector3(
          centers.reduce(
            (
              sum: IAutoMovieVector3,
              segment: IPhysicalBodyCenterPoint,
            ): IAutoMovieVector3 =>
              addVector3(
                sum,
                scaleVector3(
                  segment.point(authoredGoals[segment.bone]!.pose),
                  segment.share,
                ),
              ),
            { x: 0, y: 0, z: 0 },
          ),
          assessment?.state.rootOffset ?? { x: 0, y: 0, z: 0 },
        ),
        gravity: gravity.root,
        actuation,
        supports,
        recoveryBones: physicalRecoveryLifted(recovery[body.id]),
        requested: physicalRecoveryRequested(recovery[body.id]),
        step,
        t,
      });
      if (assessment && rooted.integral)
      Object.assign(assessment.state.pressure!, rooted.integral);
      if (assessment && rooted.icp)
      Object.assign(assessment.state.icp!, rooted.icp);
      if (rooted.supportWrench) bound.supportWrenches.push(rooted.supportWrench);
      const posture: readonly string[] = assessment
        ? bound.posture[at]!
        : TRACK_PHYSICAL_WORLD_NO_POSTURE;
      const rootedSupport = trackRootSupports({
        target,
        excluded: posture,
        step,
        seconds: t,
        revision:assessment?.state.revision ?? 0,
        root: {
          bone: root.bone,
          pose: { position: base.translation(), rotation: base.rotation() },
          dynamic: rootDynamic,
        },
      });
      if (rootedSupport) {
        bound.supportPlanned[at] = rootedSupport.planned;
        Object.assign(goals, rootedSupport.goals);
      }
      let left: TrackPhysicalWorldPhysicalScene | undefined = scene;
      if (!earlyFit) {
        const contact = trackContacts(
          effort,
          step,
          t,
          assessment?.state.revision ?? 0,
          scene,
          assessment?.state,
          { contacts, recovery },
        );
        if (!contact.success) return { ...contact, value: null };
        const tracked = contact.value;
        if (tracked.planned) bound.contactTargets[at] = tracked.planned;
        Object.assign(goals, tracked.goals);
        left = tracked.scene;
      }
      diagnostics.push(...trackJoints({
      step,
      recovery,
      time: t,
      target,
      effort,
      authoredGoals,
      goals,
      dynamic,
      actuation,
      assessment,
      rooted,
      gravity,
    }));
      return observed(left);

      function located(
        failure: IAutoMovieResult.IFailure<unknown, IAutoMoviePhysicalSimulationError>,
      ): IAutoMovieResult.IFailure<null, IAutoMoviePhysicalSimulationError> {
        return {
          ...failure, value: null,
          errors: failure.errors.map((error): IAutoMoviePhysicalSimulationError => ({
            ...error,
            location: { ...error.location, subject: body.id, filmTime: t },
          })),
        };
      }
    };
  };
}
