import type {
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalRecoveryState,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import type {
  AutoMovieEnginePhysics,
} from "../../physics/AutoMovieEnginePhysics";
import type {
  AutoMovieEnginePhysicsTrackingTypes,
} from "../../physics/AutoMovieEnginePhysicsTrackingTypes";
import type {
  IAutoMovieEnginePhysicalBinding,
} from "../../physics/IAutoMovieEnginePhysicalBinding";
import type {
  IPhysicalContactTargetSeed,
} from "../physical-contact-targets/IPhysicalContactTargetSeed";
import type {
  IPhysicalContactTrackingBody,
} from "../physical-contact-tracking/IPhysicalContactTrackingBody";
import type {
  prepareTrackPhysicalCoupledTargets,
} from "../physical-contact-tracking/prepareTrackPhysicalCoupledTargets";
import { reportPhysicalCoupledTargetError } from "../physical-coupled-targets-error/reportPhysicalCoupledTargetError";
import type {
  prepareReadPhysicalScene,
} from "../physical-simulation/prepareReadPhysicalScene";
import {
  preparePlanPhysicalContactTargets,
} from "../physical-support-planning/preparePlanPhysicalContactTargets";
import { planPhysicalTargetInterval } from "../physical-target-interval/planPhysicalTargetInterval";
import { preparePhysicalTargetInterval } from "../physical-target-interval/preparePhysicalTargetInterval";

export function prepareTrackPhysicalContactTargets(
  input: IAutoMoviePhysicalSimulationInput.IInput,
  prepared: IPhysicalContactTrackingBody,
  bound: IAutoMovieEnginePhysicalBinding,
  readScene: ReturnType<typeof prepareReadPhysicalScene>,
  trackCoupled: ReturnType<typeof prepareTrackPhysicalCoupledTargets> | undefined,
): (
  target: IAutoMoviePhysicalSimulationInput.ITarget,
  step: number,
  t: number,
  revision?: number,
  scene?: Record<string, Record<string, IAutoMovieRigidTransform>>,
  state?: IAutoMoviePhysicalRecoveryState,
  peers?: AutoMovieEnginePhysicsTrackingTypes.IContactTargetsPeers,
) => IAutoMovieResult<AutoMovieEnginePhysics.ITrackPhysicalContactTargetsResult, IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError> {
  const { body, index: at, seed: seedAt, supports } = prepared;
  const { rate } = input;
  const nativeRate: number = rate * input.substeps!;
  const kinematic: boolean = body.mode.kind === "kinematic";
  const plan: ReturnType<
    typeof preparePlanPhysicalContactTargets
  > = preparePlanPhysicalContactTargets({
    body: body.id,
    profiles: bound.profiles,
    selfAvoidance: body.selfAvoidance,
    geometry: bound.geometry!,
    floor: input.floor - input.contactTolerance!,
  });
  return (
    target: IAutoMoviePhysicalSimulationInput.ITarget,
    step: number,
    t: number,
    revision: number = 0,
    scene?: Record<string, Record<string, IAutoMovieRigidTransform>>,
    state?: IAutoMoviePhysicalRecoveryState,
    peers?: AutoMovieEnginePhysicsTrackingTypes.IContactTargetsPeers,
  ): IAutoMovieResult<AutoMovieEnginePhysics.ITrackPhysicalContactTargetsResult, IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError> => {
    if (
    (!target.bindings?.length &&
      !target.pointBounds?.length &&
      !body.selfAvoidance) ||
    (target.strength === 0 && !kinematic)
  )
    return { success: true, value: { scene } };
    let fitted = bound.contactTargets[at];
    let read: typeof scene = scene;
    if (fitted?.plan.step !== step || fitted.plan.revision !== revision) {
      const viewed: NonNullable<typeof scene> =
      scene ?? readScene();
      read = viewed;

    // A coupled member's plan is written with every other member's plan.
      if (target.coupledGroup !== undefined) {
        if (peers === undefined || trackCoupled === undefined)
          return {
            success: false,
            value: { scene: viewed },
            errors: [
              reportPhysicalCoupledTargetError(
                {
                  step,
                  group: target.coupledGroup,
                  members: [body.id],
                  kind: "refused",
                  reason: "declaration",
                  detail: "Coupled tracking requires an admitted group and every member's receipts and balance state.",
                },
                t,
              ),
            ],
          };
        const coupled = trackCoupled(at, {
          target,
          step,
          t,
          revision,
          scene: viewed,
          contacts: peers.contacts,
          recovery: peers.recovery,
        });
        if (!coupled.success) return { ...coupled, value: { scene: viewed } };
        fitted = bound.contactTargets[at]!;
      } else {
        const seeded = seedAt(
          target,
          step,
          revision,
          viewed,
        );
        if (!seeded.success)
          return {
            ...seeded,
            value: { scene: viewed },
            errors: seeded.errors.map((error): IAutoMoviePhysicalSimulationError => ({
              ...error,
              location: { ...error.location, subject: body.id, filmTime: t },
            })),
          };
        const seed: IPhysicalContactTargetSeed = seeded.value;
        const outcome = plan({
          targets: seed.targets,
          actual: { ...viewed, [body.id]: seed.actual },
          bindings: target.bindings ?? [],
          pointBounds: target.pointBounds,
          supports: supports(target, step / rate, step, state),
        });
        if (!outcome.success)
          return {
            ...outcome,
            value: { scene: viewed },
            errors: outcome.errors.map((error): IAutoMoviePhysicalSimulationError => ({
              ...error,
              location: { ...error.location, subject: body.id, filmTime: t },
            })),
          };
        const next = planPhysicalTargetInterval({
          step,
          revision,
          time: t,
          rate,
          nativeRate,
          previous: fitted?.plan,
          initial: seed.initial,
          targets: outcome.value.targets,
        }, fitted?.sample);
        fitted = preparePhysicalTargetInterval(next, rate);
      }
    }
    return { success: true, value: {
      scene: read,
      planned: fitted,
      goals: fitted!.sample(t),
    } };
  };
}
