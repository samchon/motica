import { prepareMovingFrame } from "../../../carrier-support/human-support-frame/prepareMovingFrame";
import { readSupportObservation } from "../../../carrier-support/readSupportObservation";
import { withContactWarnings } from "../../../partner-contact/withContactWarnings";
import {
  AutoMovieEngineKinematics,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieConstraintError,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanForce,
  IAutoMovieMotionHumanImpulse,
  IAutoMovieMotionHumanPerturb,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanStagger,
  IAutoMovieMotionHumanSupportFrame,
  IAutoMovieMotionTarget,
  IAutoMovieResolveBalanceOutcome,
  IAutoMovieResolveCenterOfMass,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanReaction,
} from "../../../../reaction/AutoMovieMotionHumanReaction";
import { readHumanActionPlan } from "../../../action-preparation/readHumanActionPlan";
import { prepareHumanPlan } from "../../../action-preparation/prepareHumanPlan";
import { preparePoseBones } from "../../../body-kinematics/preparePoseBones";
import {
  entry as humanSupportCarryEntry,
} from "../../../carrier-support/human-support-carry/entry";
import {
  posture as humanSupportCarryPosture,
} from "../../../carrier-support/human-support-carry/posture";
import {
  prepareOf,
} from "../../../carrier-support/human-support-carry/prepareOf";
import {
  entered,
} from "../../../carrier-support/human-support-frame/entered";
import {
  prepareAt,
} from "../../../carrier-support/human-support-frame/prepareAt";
import {
  prepareReadHumanFoot,
} from "../../../foot-support/prepareReadHumanFoot";
import {
  prepare,
} from "../../../grappling/human-force-response/prepare";
import {
  prepareHumanFrameLocal,
} from "../../../reference-frames/prepareHumanFrameLocal";
import type {
  IAdmittedStagger,
} from "../../balance/stagger-recovery/IAdmittedStagger";
import {
  STAGGER_FIRST_LANDING,
} from "../../balance/stagger/STAGGER_FIRST_LANDING";
import {
  planRecoveredStagger,
} from "../../balance/stagger/planRecoveredStagger";
import { staggerRecovery } from "../../balance/staggerRecovery";
import { collapse } from "../../fall/collapse";
import { PERTURB_ACTION_ACCEPTS } from "./PERTURB_ACTION_ACCEPTS";
import { PERTURB_ACTION_INTERRUPTS } from "./PERTURB_ACTION_INTERRUPTS";
import { PERTURB_ACTION_PHYSICAL } from "./PERTURB_ACTION_PHYSICAL";
import type { PlanAsked } from "./prepare-perturb/PlanAsked";
import type { PlanChosen } from "./prepare-perturb/PlanChosen";
import { SOCKETS } from "./prepare-perturb/SOCKETS";
import { absorb } from "./prepare-perturb/absorb";
import { prepareDecide } from "./prepare-perturb/prepareDecide";
import { preparePerturbStepTime } from "./preparePerturbStepTime";
import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";
import { noHumanMotionValue } from "../../../human-refusal-diagnostics/noHumanMotionValue";
import { toHumanMotionError } from "../../../human-refusal-diagnostics/toHumanMotionError";

/**
 * Plan a perturbation.
 * Parameter context: The action's context.
 * Returns: The plan.
 * When the author's outcome is not what the impulse
 * can produce, or the impulse needs more than one capture step.
 */
export function preparePerturb(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPerturb.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const material: IAutoMovieMotionHumanContactWindow.ISupport =
    entered(context);
  // A prop-borne entry is read relative to the bearing frame's motion at
  // the onset; ground and partner supports keep the world entry.
  const moving: ReturnType<typeof prepareMovingFrame> | undefined =
    material.kind === "prop" ? prepareMovingFrame(context, material) : undefined;
  const measured: ReturnType<ReturnType<typeof prepareAt>> | undefined =
    moving === undefined ? undefined : prepareAt(context, material, moving)(context.entry.time);
  if (measured?.success === false) return { ...measured, value: null };
  const frame: IAutoMovieMotionHumanSupportFrame.IFrame | undefined = measured?.value;
  const start: ReturnType<NonNullable<typeof moving>> | undefined =
    context.offset === context.entry.time ? undefined : moving?.(context.offset);
  if (start?.success === false)
    return withContactWarnings({ ...start, value: null }, measured);
  const opening: IAutoMovieRigidTransform | undefined = start?.value ?? frame;
  const entry: IAutoMovieMotionHumanEntryState =
    frame === undefined
      ? context.entry
      : humanSupportCarryEntry(context, frame);
  const model: IAutoMovieResolveCenterOfMass.IModel = body.massModel;
  const length: number =
    AutoMovieEngineKinematics.resolveAutoMovieCenterOfMassPendulum(
      body.measure.hipHeight,
    );
  const w0: number =
    AutoMovieEngineKinematics.resolveAutoMovieCenterOfMassFrequency(length);

  // The impulses within one pendulum time constant before the start.
  const impulses: IAutoMovieMotionHumanImpulse[] = (
    context.forces?.(-1 / w0, 0) ?? []
  ).filter(
    (f: IAutoMovieMotionHumanForce): f is IAutoMovieMotionHumanImpulse =>
      f.kind === "impulse",
  );
  const applied: IAutoMovieVector3 = impulses.reduce(
    (
      sum: IAutoMovieVector3,
      f: IAutoMovieMotionHumanImpulse,
    ): IAutoMovieVector3 => AutoMovieEngineVector3.add(sum, f.impulse),
    { x: 0, y: 0, z: 0 },
  );
  // In the accelerating bearing frame the body feels the inertial load
  // -mass * acceleration. Apply its onset value for the same pendulum time
  // constant as the explicit impulse window. Uniform travel contributes no
  // load, and the entry velocity has already removed that travel.
  const impulse: IAutoMovieVector3 =
    frame === undefined
      ? applied
      : AutoMovieEngineVector3.add(
          applied,
          AutoMovieEngineVector3.scale(frame.acceleration, -model.mass / w0),
        );
  // Prepare both sides' fixed socket demand without observing planted
  // state before the original pose admission and centre measurement. Each
  // bone is asked once, the colliders' first.
  const requestedBones: AutoMovieHumanoidBone[] = [...body.colliders.bones];
  for (const sockets of SOCKETS)
    for (const socket of sockets) {
      const bone: AutoMovieHumanoidBone = body.surfaces.sockets[socket].bone;
      if (!requestedBones.includes(bone)) requestedBones.push(bone);
    }
  const bones: IAutoMovieResolvedBones = preparePoseBones(
    body,
    requestedBones,
  )(entry.pose);
  const centre: IAutoMovieVector3 =
    AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(model)(
      bones,
    );
  const planted: AutoMovieHumanSide[] = (["left", "right"] as const).filter(
    (side: AutoMovieHumanSide): boolean => entry.feet[side].planted,
  );
  const bearing: readonly AutoMovieHumanSide[] =
    planted.length === 0 ? ["left", "right"] : planted;
  const support: IAutoMovieVector3[] = prepareReadHumanFoot(body)(bones).base(
    bearing,
  );
  // The steps' times are `stagger`'s: each later one after the swing of a
  // recovery step in the push's direction from the heading, the first at
  // the landing of the step `stagger` itself takes, read from its plan.
  const swing: number = preparePerturbStepTime(entry.posture.yaw)(impulse);

  const decide: ReturnType<typeof prepareDecide> =
    prepareDecide({
      centre,
      velocity: entry.velocity.linear,
      mass: model.mass,
      impulse,
      length,
      support,
      reach: body.measure.thigh + body.measure.shank,
      margin: body.measure.footLength / 2,
      step: swing,
    });

  // The absorb's bound and the velocity after the impulse do not depend on
  // the step's landing; past the absorb, the landing is the one `stagger`
  // lays for this push, and a push it cannot catch is a fall.
  const projected = decide(
    STAGGER_FIRST_LANDING.seconds,
  );
  const warnings: IAutoMovieMotionError[] = [
    ...(measured?.warnings ?? []),
    ...(start?.warnings ?? []),
  ];
  for (const finding of projected.warnings ?? [])
    warnings.push(balanceFinding(finding, 0));
  if (!projected.success)
    return {
      success: false,
      value: null,
      errors: projected.errors.map((finding) => balanceFinding(finding, 0)),
      warnings,
    };
  const balanced: IAutoMovieResolveBalanceOutcome.IOutcome = projected.value;
  const magnitude: number = Math.hypot(impulse.x, impulse.z);
  const speed: number = Math.hypot(balanced.velocity.x, balanced.velocity.z);
  const push: IAutoMovieVector3 =
    magnitude > 0
      ? { x: impulse.x / magnitude, y: 0, z: impulse.z / magnitude }
      : { x: 0, y: 0, z: 0 };
  // The side the impulse comes from: a point behind the push.
  const from: IAutoMovieMotionTarget = {
    kind: "point",
    at: AutoMovieEngineVector3.subtract(entry.posture.root, push),
    frame: "world",
  };
  // Past the absorb, the stagger's own admission decides whether its
  // recovery steps catch this push (`staggerRecovery`); a push they do not
  // catch is a fall, and any other refusal of the stagger is this law's.
  const staggered: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStagger.IParams> =
    {
      ...context,
      entry,
      params: { target: from, speed: Math.max(speed, Number.MIN_VALUE) },
    };
  const checked: ReturnType<typeof staggerRecovery> | null =
    balanced.outcome === "absorb" ? null : staggerRecovery(staggered);
  warnings.push(...(checked?.warnings ?? []));
  if (checked !== null && !checked.success) return { ...checked, warnings };
  const admitted: IAdmittedStagger | null = checked?.value ?? null;
  const planned: ReturnType<typeof planRecoveredStagger> | null =
    admitted === null || admitted.recovery === null
      ? null
      : planRecoveredStagger(staggered, admitted.recovery, admitted.fixed);
  warnings.push(...(planned?.warnings ?? []));
  if (planned !== null && !planned.success) {
    if (planned.value === null) return { ...planned, value: null, warnings };
    const partial: ReturnType<typeof preparedRecovery> = preparedRecovery(planned.value);
    return {
      ...planned, warnings,
      errors: partial.success ? planned.errors : [...planned.errors, ...partial.errors],
      value: partial.value === null ? null : { ...partial.value, events: [], interrupts: {} },
    };
  }
  const caught: IAutoMovieMotionHumanActionPlan | null = planned?.value ?? null;
  const landing: IAutoMovieMotionEvent | undefined = caught?.events.find(
    (e: IAutoMovieMotionEvent): boolean => e.name === "caught",
  );
  let outcome: IAutoMovieResolveBalanceOutcome.IOutcome = balanced;
  if (balanced.outcome !== "absorb") {
    if (landing === undefined) outcome = { ...balanced, outcome: "fall" };
    else {
      const confirmed = decide(landing.time);
      for (const finding of confirmed.warnings ?? [])
        warnings.push(balanceFinding(finding, landing.time));
      if (!confirmed.success)
        return {
          success: false,
          value: null,
          errors: confirmed.errors.map((finding) => balanceFinding(finding, landing.time)),
          warnings,
        };
      outcome = confirmed.value;
    }
  }
  const requested: NonNullable<
    IAutoMovieMotionHumanPerturb.IParams["outcome"]
  > = context.params.outcome ?? "auto";

  // The two-body outcomes are the two-body response's, which
  // answers them before this law plans its own.
  if (
    requested === "resist" ||
    requested === "yield" ||
    requested === "thrown"
  ) {
    const response: ReturnType<typeof prepare> = prepare(context, requested, outcome);
    const combined: IAutoMovieMotionError[] = [...warnings, ...(response.warnings ?? [])];
    return combined.length === 0 ? response : { ...response, warnings: combined };
  }
  const asked: PlanAsked = requested;
  const chosen: PlanChosen = asked === "auto" ? outcome.outcome : asked;
  if (asked !== "auto" && asked !== outcome.outcome)
    return { ...refuseHumanMotion({
      kind: "parameter",
      axis: "outcome",
      value: asked,
      feasible: {
        kind: "range",
        minimum:
          asked === "absorb"
            ? 0
            : asked === "step"
              ? outcome.bounds.absorb
              : outcome.bounds.step,
        maximum:
          asked === "absorb"
            ? outcome.bounds.absorb
            : asked === "step"
              ? outcome.bounds.step
              : null,
        unit: "N s",
      },
      reason: `${frame === undefined ? "an impulse" : "a net balance impulse"} of ${magnitude.toFixed(1)} N s on ${model.mass.toFixed(1)} kg ends in ${outcome.outcome}, not ${asked}`,
      fix: `give an impulse in the feasible range, or the outcome ${outcome.outcome}`,
    }, context.offset, centre), warnings };

  // Every outcome is planned on the support as it stands at the onset,
  // then carried by the support's motion. Each contact the plan lays on the
  // ground lies on the bearing material instead, so a fall's seat and back
  // land support-local on a moving deck.
  function preparedRecovery(
    plan: IAutoMovieMotionHumanActionPlan,
  ): ReturnType<typeof preparePerturb> {
    const settled: ReturnType<typeof readHumanActionPlan> = readHumanActionPlan(plan, context);
    warnings.push(...(settled.warnings ?? []));
    if (settled.value === null) return { ...noHumanMotionValue(settled), warnings };
    const played: ReturnType<typeof carry> = carry({
      ...prepareHumanPlan(settled.value),
      end: plan.end,
      interrupts: PERTURB_ACTION_INTERRUPTS,
      ...(plan.contact === undefined ? {} : { decisive: plan.contact }),
      ...(plan.physicalWindow === undefined
        ? {}
        : { physicalWindow: plan.physicalWindow }),
      ...(plan.balanceWindow === undefined
        ? {}
        : { balanceWindow: plan.balanceWindow }),
    });
    return settled.success ? played : {
      ...settled, warnings, value: { ...played.value, events: [], interrupts: {} },
    };
  }
  function carry(
    motion: IAutoMovieMotionHumanPrepared,
  ): IAutoMovieResult.ISuccess<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError> {
    if (moving === undefined || opening === undefined) return finished(motion);
    const world: (t: number) => IAutoMovieRigidTransform =
      (t: number): IAutoMovieRigidTransform =>
        t === context.offset ? opening : readSupportObservation(context, moving(t)) ?? opening;
    const carryAt: ReturnType<typeof prepareOf> =
      prepareOf(opening, world);
    function placed(
      read: IAutoMovieMotionHumanActionPlan.Read,
    ): IAutoMovieMotionHumanActionPlan.Read {
      return (t, projection, evaluation) => {
        const carry = carryAt(context.offset + t);
        return humanSupportCarryPosture(carry, read(t, projection, evaluation));
      };
    }
    return finished({
      ...motion,
      contacts: motion.contacts.map((contact) =>
        contact.support.kind === "ground"
          ? { ...contact, support: material }
          : contact,
      ),
      tracks: motion.tracks.map((track): IAutoMovieMotionHumanPreparedTrack => {
        if (track.type !== "posture") return track;
        const {
          still: _still,
          legsStill: _legsStill,
          prepareRead,
          ...moved
        } = track;
        return {
          ...moved,
          read: placed(track.read),
          ...(prepareRead === undefined
            ? {}
            : { prepareRead: (channels) => placed(prepareRead(channels)) }),
        };
      }),
    });
  }
  function finished(
    motion: IAutoMovieMotionHumanPrepared,
  ): IAutoMovieResult.ISuccess<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError> {
    return {
      success: true,
      value: {
        ...motion,
        physical: PERTURB_ACTION_PHYSICAL,
        accepts: PERTURB_ACTION_ACCEPTS,
        interrupts: PERTURB_ACTION_INTERRUPTS,
      },
      warnings,
    };
  }
  function balanceFinding(finding: IAutoMovieConstraintError, time: number): IAutoMovieMotionError {
    return toHumanMotionError({
        kind: "base",
        axis: finding.axis ?? finding.path,
        value: finding.value,
        feasible: finding.feasible,
        reason: finding.reason,
        fix: finding.fix,
        source: finding,
    }, context.offset + time, centre, finding.severity);
  }
  if (chosen === "step") {
    if (outcome.steps.length > 1)
      return { ...refuseHumanMotion({
        kind: "parameter",
        axis: "outcome",
        value: "step",
        feasible: null,
        reason: `the impulse needs ${outcome.steps.length} capture steps; this first pass lays one`,
        fix: "give a smaller impulse, or the outcome fall",
      }, context.offset, centre), warnings };
    return preparedRecovery(caught!);
  }
  // A fall goes the way the push goes in the body's frame: a push from
  // behind pitches it forward, one from the side topples it to the other
  // side, and one from ahead knocks it down backward as before.
  if (chosen === "fall") {
    const local: IAutoMovieVector3 = prepareHumanFrameLocal({
      origin: { x: 0, y: 0, z: 0 },
      yaw: entry.posture.yaw,
    })(push);
    if (local.z >= -Math.abs(local.x) && Math.hypot(local.x, local.z) > 0) {
      const falling: ReturnType<typeof collapse> = collapse({
          ...context,
          entry,
          params: {
            direction: local.z >= Math.abs(local.x) ? "forward" : "sideways",
            side: local.x >= 0 ? "left" : "right",
            target: from,
          },
        });
      warnings.push(...(falling.warnings ?? []));
      if (falling.success) return carry(falling.value);
      return { ...falling, warnings, value: falling.value === null ? null : carry(falling.value).value };
    }
    const down: ReturnType<typeof AutoMovieMotionHumanReaction.knockdown> =
      AutoMovieMotionHumanReaction.knockdown({
        ...context,
        entry,
        params: { target: from },
      });
    warnings.push(...(down.warnings ?? []));
    if (down.success) return carry(down.value);
    if (down.value === null) return { ...down, warnings };
    const partial: IAutoMovieMotionHumanPrepared = carry(down.value).value;
    return { ...down, warnings, value: { ...partial, interrupts: {} } };
  }
  const recovered = absorb(context, outcome, push);
  warnings.push(...(recovered.warnings ?? []));
  const recovery: typeof recovered.value = recovered.value;
  if (recovery === null) return { ...noHumanMotionValue(recovered), warnings };
  const placed: ReturnType<typeof preparedRecovery> = preparedRecovery(recovery);
  if (recovered.success) return placed;
  return {
    ...recovered, value: placed.value, warnings,
    errors: placed.success ? recovered.errors : [...recovered.errors, ...placed.errors],
  };
}
