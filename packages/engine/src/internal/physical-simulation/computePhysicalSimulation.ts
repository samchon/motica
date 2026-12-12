import type {
  IAutoMovieContactReceipt,
  IAutoMoviePhysicalControllerCheckpoint,
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalCoupledTargetFit,
  IAutoMoviePhysicalFrame,
  IAutoMoviePhysicalHandoff,
  IAutoMoviePhysicalSimulation,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { AutoMovieEnginePhysicalSpanContacts } from "../../physics/AutoMovieEnginePhysicalSpanContacts";
import type { AutoMovieEnginePhysicalStepPlanner } from "../../physics/AutoMovieEnginePhysicalStepPlanner";
import type { AutoMovieEnginePhysics } from "../../physics/AutoMovieEnginePhysics";
import { AutoMovieEnginePhysicsCache } from "../../physics/AutoMovieEnginePhysicsCache";
import type { AutoMovieEngineXpbdArticulation } from "../../physics/AutoMovieEngineXpbdArticulation";
import type { AutoMovieEngineXpbdBody } from "../../physics/AutoMovieEngineXpbdBody";
import type { AutoMovieEngineXpbdWorld } from "../../physics/AutoMovieEngineXpbdWorld";
import type {
  IAutoMovieEnginePhysicalBinding,
} from "../../physics/IAutoMovieEnginePhysicalBinding";
import { prepareSolvePhysicalCompliantContacts } from "../compliant-contact/prepareSolvePhysicalCompliantContacts";
import { preparePhysicalSupportReceiptIndex } from "../physical-balance/preparePhysicalSupportReceiptIndex";
import { capturePhysicalSimulationCheckpoint } from "../physical-checkpoint/capturePhysicalSimulationCheckpoint";
import { checkpointPhysicalSimulation } from "../physical-checkpoint/checkpointPhysicalSimulation";
import { restorePhysicalSimulationCheckpoint } from "../physical-checkpoint/restorePhysicalSimulationCheckpoint";
import { prepareCollectPhysicalContacts } from "../physical-contact-recording/prepareCollectPhysicalContacts";
import { preparePhysicalContactHooks } from "../physical-contact-recording/preparePhysicalContactHooks";
import { prepareRecordPhysicalContact } from "../physical-contact-recording/prepareRecordPhysicalContact";
import { preparePhysicalReleaseReceiptIndex } from "../physical-contact-release/preparePhysicalReleaseReceiptIndex";
import { createNativePhysicalGeometryQueries } from "../physical-geometry/createNativePhysicalGeometryQueries";
import { prepareCheckPhysicalReturnPath } from "../physical-outcomes/prepareCheckPhysicalReturnPath";
import { physicalInputDigest } from "../physical-playback/physicalInputDigest";
import type { IPhysicalSettlingContext } from "../physical-settling/IPhysicalSettlingContext";
import { preparePhysicalSettle } from "../physical-settling/preparePhysicalSettle";
import { preparePhysicalSettledHold } from "../physical-settling/preparePhysicalSettledHold";
import { preparePhysicalSettledMembership } from "../physical-settling/preparePhysicalSettledMembership";
import { preparePhysicalSettledReach } from "../physical-settling/preparePhysicalSettledReach";
import { preparePhysicalWake } from "../physical-settling/preparePhysicalWake";
import { restorePhysicalSettledBodies } from "../physical-settling/restorePhysicalSettledBodies";
import { preparePhysicalSpanContactsRecord } from "../physical-span/preparePhysicalSpanContactsRecord";
import { preparePhysicalSpanPoseEntry } from "../physical-span/preparePhysicalSpanPoseEntry";
import { preparePhysicalTargetInterval } from "../physical-target-interval/preparePhysicalTargetInterval";
import { physicalStepPlannerPlan } from "../step-planner/physicalStepPlannerPlan";
import { length, scale } from "../vectors/vector3";
import { prepareXpbdArticulationImpulse } from "../xpbd-articulation/prepareXpbdArticulationImpulse";
import type { IPhysicalSimulationAdmitted } from "./IPhysicalSimulationAdmitted";
import type { IPhysicalSimulationBlow } from "./IPhysicalSimulationBlow";
import type { IPhysicalSimulationFloored } from "./IPhysicalSimulationFloored";
import type { IPhysicalSimulationSoftening } from "./IPhysicalSimulationSoftening";
import { admitPhysicalSimulationInput } from "./admitPhysicalSimulationInput";
import { bindPhysicalWorld } from "./bindPhysicalWorld";
import { computePhysicalKinematicFrames } from "./computePhysicalKinematicFrames";
import { hasPhysicalHandoff } from "./hasPhysicalHandoff";
import { preparePhysicalFloorShapes } from "./preparePhysicalFloorShapes";
import { prepareReadPhysicalFrame } from "./prepareReadPhysicalFrame";
import { prepareTrackPhysicalWorld } from "./prepareTrackPhysicalWorld";
import { refusePhysicalFloorEscape } from "./refusePhysicalFloorEscape";
import { yieldPhysicalSimulation } from "./yieldPhysicalSimulation";

/**
 * Compute a physical simulation run, borrowing a proven prefix of `previous`.
 *
 * `build` makes the run object from the admitted input, the cache, the
 * solved step count, the tracking diagnostics and the coupled fits; `owns`
 * tells a run this solver computed, which already carries the current
 * policy's identity, from a supplied structural one.
 */
export async function computePhysicalSimulation(
  input: IAutoMoviePhysicalSimulationInput.IInput,
  previous: IAutoMoviePhysicalSimulation | undefined,
  signal: AbortSignal | undefined,
  progress: ((completed: number, total: number) => void) | undefined,
  build: (
    owned: IAutoMoviePhysicalSimulationInput.IInput,
    cache: AutoMovieEnginePhysicsCache,
    recomputedSteps: number,
    tracking: IAutoMoviePhysicalSimulationInput.IDiagnostic[],
    coupledTargetFits: IAutoMoviePhysicalCoupledTargetFit.ISeries | undefined,
  ) => IAutoMoviePhysicalSimulation,
  owns: (run: IAutoMoviePhysicalSimulation) => boolean,
): Promise<IAutoMovieResult<
  IAutoMoviePhysicalSimulation,
  IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulation.IPrefix | null
>> {
  signal?.throwIfAborted();
  const admitted = admitPhysicalSimulationInput(input);
  if (!admitted.success) return admitted;
  const { owned, schedule }: IPhysicalSimulationAdmitted = admitted.value;
  const identity: string = physicalInputDigest(owned);
  if (
    previous?.cache.protocol === AutoMovieEnginePhysicsCache.protocol &&
    previous.cache.identity === identity
  ) {
    progress?.(
      Math.round(owned.duration * owned.rate),
      Math.round(owned.duration * owned.rate),
    );
    signal?.throwIfAborted();
    return { success: true, value: previous };
  }
  const cache: AutoMovieEnginePhysicsCache = new AutoMovieEnginePhysicsCache(
    identity,
    owned.rate,
    owned.duration,
  );
  function completedPrefix(): IAutoMoviePhysicalSimulation.IPrefix | null {
    const last = cache.frames.at(-1);
    return last === undefined
      ? null
      : Object.freeze({
          rate: owned.rate,
          end: last.time,
          frames: Object.freeze(cache.frames),
        });
  }
  const count: number = Math.round(owned.duration * owned.rate);

  // Every authored blow is known before the run, so a resumed run lists the
  // same ones; the solver applies each at its step's first substep.
  const pushed = new Set<string>();
  for (const impulse of owned.impulses)
    if (
      impulse.step <= count &&
      length(impulse.impulse) > 0
    ) {
      pushed.add(impulse.body);
      cache.impulses.push({
        body: impulse.body,
        time: (impulse.step - 1) / owned.rate,
      });
    }
  const diagnostics: IAutoMoviePhysicalSimulationInput.IDiagnostic[] = [];

  // A refit later in the same step replaces that step's report.
  const coupling:
    | IAutoMovieEnginePhysicalBinding.ICoupledTargetRun
    | undefined = schedule && { schedule, fits: [] };

  // A fully kinematic film constructs no dynamics world and takes no solver steps.
  const simulated: number = owned.bodies.reduce(
    (total: number, body: IAutoMoviePhysicalSimulationInput.IBody): number =>
      total + (body.mode.kind === "kinematic" ? 0 : 1),
    0,
  );
  if (simulated === 0) {
    const outcome = await computePhysicalKinematicFrames(
      owned,
      cache,
      signal,
      progress,
      coupling,
    );
    if (!outcome.success) return { ...outcome, value: completedPrefix() };
    return { success: true, value: build(owned, cache, 0, diagnostics, coupling?.fits) };
  }
  {
    const kept: number = checkpointPhysicalSimulation(owned, previous);
    // A run from this solver already carries the current policy's identity.
    // For a supplied structural run, prove it before borrowing any prefix.
    const start: number =
      kept > 0 &&
      !owns(previous!) &&
      previous!.cache.identity !== physicalInputDigest(previous!.input)
        ? 0
        : kept;
    const plan: AutoMovieEnginePhysicalStepPlanner.IResult =
      physicalStepPlannerPlan(start, count, owned.checkpointEvery);

    const world: AutoMovieEngineXpbdWorld =
      restorePhysicalSimulationCheckpoint(
        owned,
        previous,
        cache,
        start,
        diagnostics,
      );
    const bound: IAutoMovieEnginePhysicalBinding = bindPhysicalWorld(
      world,
      owned,
      start > 0,
    );
    const bodyPlaces: Map<string, number> = new Map();
    bound.ids.forEach((id, index): void => { bodyPlaces.set(id, index); });
    bound.coupling = coupling;

    // The equal prefix keeps the reports of its completed steps.
    if (coupling && start > 0)
      for (const [step, reports] of (
        previous!.coupledTargetFits ?? []
      ).entries())
        if (step <= start && reports) coupling.fits[step] = [...reports];
    if (start === 0) cache.ownership.push(...bound.ownership);
    bound.ownership = cache.ownership;
    bound.supportWrenches = cache.supportWrenches;
    const resumed: IAutoMoviePhysicalControllerCheckpoint | undefined =
      previous?.cache.controllerCheckpoints[start];
    if (start > 0)
      for (const [id, state] of Object.entries(resumed!.handoffs ?? {})) {
        const body: number = bodyPlaces.get(id)!;
        bound.handoffs[body] = bound.bones[body]!.map(
          (bone: string): IAutoMoviePhysicalHandoff | undefined =>
            Object.hasOwn(state, bone) ? structuredClone(state[bone]) : undefined,
        );
      }
    if (start > 0)
      for (const id of resumed!.released ?? [])
        bound.released[bodyPlaces.get(id)!] = true;
    if (start > 0)
      for (const [id, planned] of Object.entries(
        resumed!.contactTargets ??
          {},
      ))
        bound.contactTargets[bodyPlaces.get(id)!] =
          preparePhysicalTargetInterval(
            structuredClone(planned),
            owned.rate,
          );
    if (start > 0)
      for (const [id, planned] of Object.entries(
        resumed!.balanceTargets ??
          {},
      ))
        bound.planned[bodyPlaces.get(id)!] =
          preparePhysicalTargetInterval(
            structuredClone(planned),
            owned.rate,
          );
    if (start > 0)
      for (const [id, planned] of Object.entries(
        resumed!.supportTargets ??
          {},
      ))
        bound.supportPlanned[bodyPlaces.get(id)!] =
          preparePhysicalTargetInterval(
            structuredClone(planned),
            owned.rate,
          );
    if (start > 0)
      for (const [id, started, handed] of resumed!.spanPlayback ?? []) {
        const recorded = cache.recovery[id]?.span;
        if (recorded !== undefined)
          bound.spans[bodyPlaces.get(id)!] =
            preparePhysicalSpanPoseEntry(recorded, started, handed);
      }
    if (
      bound.handoffs.some(hasPhysicalHandoff) ||
      owned.bodies.some(
        (body: IAutoMoviePhysicalSimulationInput.IBody): boolean =>
          !!body.selfAvoidance ||
          // A stated push can play a balance span with authored ownership,
          // even when every declared target leaves ownership unchanged.
          (body.mode.kind !== "kinematic" &&
            body.balance !== undefined &&
            pushed.has(body.id)) ||
          body.targets.some(
            (target: IAutoMoviePhysicalSimulationInput.ITarget): boolean =>
              !!target.bindings?.length ||
              !!target.pointBounds?.length ||
              target.coupledGroup !== undefined ||
              target.dynamicSegments !== undefined,
          ),
      )
    )
      bound.geometry ??= createNativePhysicalGeometryQueries();
    if (start > 0)
      for (const id of resumed!.contactReleased ?? []) {
        const at: number = bodyPlaces.get(id) ?? -1;
        if (at < 0) {
          if (!bound.contactReleaseOrder.includes(id))
            bound.contactReleaseOrder.push(id);
        } else if (bound.contactReleased[at] === false) {
          bound.contactReleased[at] = true;
          bound.contactReleaseOrder.push(at);
        }
      }
    const membership: ReturnType<typeof preparePhysicalSettledMembership> =
      preparePhysicalSettledMembership(bound);
    if (start > 0)
      restorePhysicalSettledBodies(
        bound,
        resumed!,
        membership,
      );
    await yieldPhysicalSimulation(
      start,
      count,
      owned.yieldEvery,
      signal,
      progress,
    );
    world.timestep = 1 / (owned.rate * owned.substeps!);

    world.allowedError = owned.contactTolerance!;
    world.contactFrequency = owned.contactFrequency!;
    const readFrame: (t: number) => IAutoMoviePhysicalFrame =
      prepareReadPhysicalFrame(bound, bound.settled);
    if (start === 0) {
      cache.frames.push(readFrame(0));
      cache.checkpoints[0] = world.takeSnapshot();
    }
    const active: IAutoMovieContactReceipt[] = [];
    const filter: AutoMovieEngineXpbdWorld.Filter =
      preparePhysicalContactHooks(owned, bound);
    if (start > 0) {
      const state: IAutoMoviePhysicalControllerCheckpoint =
        cache.controllerCheckpoints[start]!;
      const contacts: Map<string, IAutoMovieContactReceipt> = new Map();
      for (const receipt of cache.contacts) contacts.set(receipt.id, receipt);
      for (const [, id] of state.active) active.push(contacts.get(id)!);
      const softened = new Map(state.softened);
      for (const [at, body] of bound.ids.entries())
        for (const [segment, bone] of bound.bones[at]!.entries()) {
          const until = softened.get(`${body}/${bone}`);
          if (until !== undefined) bound.segments[at]![segment]!.softened = until;
        }
    }
    const releaseIndex: ReturnType<typeof preparePhysicalReleaseReceiptIndex> =
      preparePhysicalReleaseReceiptIndex(owned.bodies, cache.contacts);
    const settling: IPhysicalSettlingContext = {
      world,
      input: owned,
      bound,
      membership,
      contacts: cache.contacts,
      prepareReleaseSampler: releaseIndex?.prepare,
      recovery: cache.recovery,
    };
    let solved: number = 0;
    const blows: IPhysicalSimulationBlow[][] = [];
    for (const impulse of owned.impulses) {
      if (Number.isSafeInteger(impulse.step)) {
        const at: number = bodyPlaces.get(impulse.body)!;
        const body: IAutoMoviePhysicalSimulationInput.IBody =
          owned.bodies[at]!;
        (blows[impulse.step] ??= []).push({
          struck:
            bound.segments[at]![bound.bones[at]!.indexOf(impulse.bone)]!,
          subject: body.id,
          point: impulse.point,
          impulse: scale(
            impulse.impulse,
            body.mode.kind === "exaggerated" ? body.mode.impulse : 1,
          ),
          softens: length(impulse.impulse) > 0,
          complianceSeconds: body.complianceDuration,
        });
      }
    }
    const floored: readonly IPhysicalSimulationFloored[] = owned.bodies.flatMap(
      (
        body: IAutoMoviePhysicalSimulationInput.IBody,
        at: number,
      ): IPhysicalSimulationFloored[] =>
        body.profile.segments.map(
          (segment, index: number): IPhysicalSimulationFloored => ({
            rigid: bound.segments[at]![index]!,
            shapes: preparePhysicalFloorShapes(segment.shapes, owned.floorBounds),
            body: body.id,
            bone: segment.bone,
          }),
        ),
    );
    const wake: ReturnType<typeof preparePhysicalWake> =
      preparePhysicalWake(settling);
    const reach: ReturnType<typeof preparePhysicalSettledReach> =
      preparePhysicalSettledReach(settling);
    const settle: ReturnType<typeof preparePhysicalSettle> =
      preparePhysicalSettle(settling);
    const hold: ReturnType<typeof preparePhysicalSettledHold> =
      preparePhysicalSettledHold(bound);
    const supportedBodies: Set<string> = new Set(
      owned.bodies
        .filter((body): boolean =>
          (body.balance?.pattern.limbs.length ?? 0) > 0 ||
          (body.supportTracking?.pattern.limbs.length ?? 0) > 0,
        )
        .map((body): string => body.id),
    );
    const supportIndex: ReturnType<typeof preparePhysicalSupportReceiptIndex> | undefined =
      supportedBodies.size === 0
        ? undefined
        : preparePhysicalSupportReceiptIndex(
            supportedBodies,
            cache.contacts,
            start / owned.rate,
            world.timestep,
          );
    const track: ReturnType<typeof prepareTrackPhysicalWorld> =
      prepareTrackPhysicalWorld(
        world,
        owned,
        bound,
        supportIndex?.read,
        releaseIndex?.prepare,
      );
    let checkReturnPath: ReturnType<typeof prepareCheckPhysicalReturnPath> | undefined;
    const strike: ReturnType<
      typeof AutoMovieEngineXpbdArticulation.prepareImpulse
    > = prepareXpbdArticulationImpulse(() => world.forest());
    // One broad-phase collection covers a frame step's substeps (Müller et
    // al. 2020, Algorithm 2); each substep still tests its own overlaps,
    // and the waking reads the substep's predicted bounds detection reads.
    const advance: ReturnType<typeof world.prepareStep> =
      world.prepareStep(filter, owned.substeps!);
    const compliant: ReturnType<
      typeof AutoMovieEnginePhysics.prepareSolvePhysicalCompliantContacts
    > = prepareSolvePhysicalCompliantContacts(
      world,
      bound.surfaces,
      world.timestep,
    );
    const recordContact = prepareRecordPhysicalContact(bound.colliders);
    const noteReceipt: ((receipt: IAutoMovieContactReceipt) => void) | undefined =
      supportIndex === undefined && releaseIndex === undefined
        ? undefined
        : (receipt): void => {
            supportIndex?.note(receipt, cache.contacts.length - 1);
            releaseIndex?.note(receipt);
          };
    const record: typeof recordContact = noteReceipt === undefined
      ? recordContact
      : (a, b, input): IAutoMovieContactReceipt => {
          const receipt: IAutoMovieContactReceipt = recordContact(a, b, input);
          noteReceipt(receipt);
          return receipt;
        };
    const collect: ReturnType<
      typeof AutoMovieEnginePhysics.prepareCollectPhysicalContacts
    > = prepareCollectPhysicalContacts(world, owned, bound, record);
    const recordSpans: ReturnType<
      typeof AutoMovieEnginePhysicalSpanContacts.prepareRecord
    > = preparePhysicalSpanContactsRecord(owned, bound, record);
    const sampleDuration: number = 1 / owned.rate;
    const soften: Map<string, IPhysicalSimulationSoftening> = new Map();
    for (const [place, body] of owned.bodies.entries()) {
      const bones: Map<string, AutoMovieEngineXpbdBody> = new Map();
      for (const [index, bone] of bound.bones[place]!.entries())
        bones.set(bone, bound.segments[place]![index]!);
      soften.set(body.id, { seconds: body.complianceDuration, bones });
    }

    // The place of the plan's next checkpoint step, which increase.
    let next: number = 0;
    for (let step: number = start + 1; step <= count; step++) {
      signal?.throwIfAborted();
      // The step's own second; a substep's is `t`.
      const time: number = step / owned.rate;
      const blowsAtStep: readonly IPhysicalSimulationBlow[] | undefined = blows[step];
      const trackStep: ReturnType<typeof track> = track(step);
      const found: IAutoMovieContactReceipt[] = [];
      let stepped: boolean = false;
      for (let substep: number = 1; substep <= owned.substeps!; substep++) {
        const tick: number = (step - 1) * owned.substeps! + substep;
        const t: number = tick / (owned.rate * owned.substeps!);
        wake(step, substep, t);

        // With every simulated body settled after the wake check, and no
        // kinematic body to follow its targets, nothing can move this
        // substep: the tracker and the solver rest and the held poses stand.
        // A kinematic body still moves, and the tracker drives it, but the
        // step then integrates no dynamic body unless the body wakes one
        // (`preparePhysicalSettledReach`), and only such a substep is
        // solved.
        if (membership.size === owned.bodies.length) continue;
        const tracked = trackStep(diagnostics, cache.recovery, cache.contacts, t);
        if (!tracked.success) return { ...tracked, value: completedPrefix() };
        if (checkReturnPath === undefined && bound.handoffs.some(hasPhysicalHandoff))
          checkReturnPath = prepareCheckPhysicalReturnPath(owned, bound);
        const returning = checkReturnPath?.(tick, "before");
        if (returning?.success === false)
          return { ...returning, value: completedPrefix() };
        if (substep === 1 && blowsAtStep !== undefined)
          for (const blow of blowsAtStep) {
            // The blow acts through the struck body's whole articulation
            // (`AutoMovieEngineXpbdArticulation.prepareImpulse`).
            const struck = strike(blow.struck, blow.point, blow.impulse);
            if (!struck.success)
              return {
                ...struck,
                value: completedPrefix(),
                errors: struck.errors.map((error): IAutoMoviePhysicalSimulationError => ({
                  ...error,
                  location: { ...error.location, subject: blow.subject, filmTime: t },
                })),
              };
            if (blow.softens) blow.struck.softened = t + blow.complianceSeconds;
          }
        // Settled bodies the predicted poses reach wake before detection.
        advance(reach);
        if (membership.size < simulated) stepped = true;
        const returned = checkReturnPath?.(tick, "after");
        if (returned?.success === false)
          return { ...returned, value: completedPrefix() };
        for (const { rigid, shapes, body, bone } of floored) {
          const pose: IAutoMovieRigidTransform = {
            position: rigid.translation(),
            rotation: rigid.rotation(),
          };
          for (const shape of shapes) {
            const bounds = shape.escape(pose);
            if (bounds !== null) return {
              ...refusePhysicalFloorEscape(owned.floorBounds, bounds, body, bone, shape.id, t),
              value: completedPrefix(),
            };
          }
        }
        for (const measured of compliant(t)) {
          record(measured.handle, measured.other, {
            ...measured,
            time,
            dt: sampleDuration,
            contacts: cache.contacts,
            active,
            found,
          });
        }
        collect(time, cache.contacts, active, found);
        recordSpans({
          recovery: cache.recovery,
          t,
          completed: time,
          step,
          contacts: cache.contacts,
          active,
          found,
        });
        for (const receipt of found) {
          if (receipt.a.body === "floor" || receipt.b.body === "floor")
            continue;
          for (const side of [receipt.a, receipt.b]) {
            const body = soften.get(side.body)!;
            body.bones.get(side.bone)!.softened = t + body.seconds;
          }
        }
      }
      if (stepped) solved++;
      const beforeHold: number = found.length;
      const members: ReadonlySet<IAutoMovieContactReceipt> = hold(
        active,
        found,
        time,
      );
      if (noteReceipt !== undefined)
        for (let at: number = beforeHold; at < found.length; at++)
          noteReceipt(found[at]!);
      // Compact the open receipts in place, in their order.
      let kept: number = 0;
      for (const receipt of active)
        if (members.has(receipt)) active[kept++] = receipt;
      active.length = kept;
      settle(step, time);
      cache.frames.push(readFrame(time));
      if (plan.snapshots[next] === step) {
        next++;
        capturePhysicalSimulationCheckpoint({
          cache,
          world,
          bound,
          active,
          step,
        });
      }
      if (step % owned.yieldEvery === 0 || step === count)
        await yieldPhysicalSimulation(
          step,
          count,
          owned.yieldEvery,
          signal,
          progress,
        );
    }
    return { success: true, value: build(owned, cache, solved, diagnostics, coupling?.fits) };
  }
}
