import type {
  IAutoMoviePhysicalBalanceReference,
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMoviePhysicalTargetInterval,
  IAutoMoviePlanPhysicalSupportTargets,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieStepPlanner,
  IAutoMovieVector3,
} from "@automovie/interface";

import type {
  AutoMovieEnginePhysicalBalance,
} from "../../physics/AutoMovieEnginePhysicalBalance";
import type {
  AutoMovieEnginePhysicalRecoverySupportGoals,
} from "../../physics/AutoMovieEnginePhysicalRecoverySupportGoals";
import type {
  AutoMovieEnginePhysicalSupportFit,
} from "../../physics/AutoMovieEnginePhysicalSupportFit";
import type {
  AutoMovieEnginePhysics,
} from "../../physics/AutoMovieEnginePhysics";
import type {
  AutoMovieEnginePhysicsTrackingTypes,
} from "../../physics/AutoMovieEnginePhysicsTrackingTypes";
import type {
  AutoMovieEngineXpbdBody,
} from "../../physics/AutoMovieEngineXpbdBody";
import { preparePhysicalBalancePlanTargets } from "../physical-balance/preparePhysicalBalancePlanTargets";
import { preparePhysicalBalanceReference } from "../physical-balance/preparePhysicalBalanceReference";
import {
  prepareRebasePhysicalTargets,
} from "../physical-joint-targets/prepareRebasePhysicalTargets";
import { preparePhysicalRecoverySupportGoalsCompute } from "../physical-push-recovery/preparePhysicalRecoverySupportGoalsCompute";
import {
  physicalRecoverySwing,
} from "../physical-recovery-steps/physicalRecoverySwing";
import { preparePhysicalSwingReferenceCompute } from "../physical-span/preparePhysicalSwingReferenceCompute";
import { preparePhysicalSwingReferencePose } from "../physical-span/preparePhysicalSwingReferencePose";
import { PHYSICAL_STANCE_BALANCE_FADE } from "../physical-stance/PHYSICAL_STANCE_BALANCE_FADE";
import {
  prepareWarmPhysicalSupportTargets,
} from "../physical-support-redundancy/prepareWarmPhysicalSupportTargets";
import { preparePhysicalSupportFitChoose } from "../physical-support/preparePhysicalSupportFitChoose";
import { planPhysicalTargetInterval } from "../physical-target-interval/planPhysicalTargetInterval";
import { preparePhysicalTargetInterval } from "../physical-target-interval/preparePhysicalTargetInterval";
import { add } from "../vectors/vector3";
import type {
  ITrackPhysicalBalanceTargetsFadingItem,
} from "./ITrackPhysicalBalanceTargetsFadingItem";
import type {
  ITrackPhysicalBalanceTargetsLimb,
} from "./ITrackPhysicalBalanceTargetsLimb";
import type {
  ITrackPhysicalBalanceTargetsRoot,
} from "./ITrackPhysicalBalanceTargetsRoot";

export function prepareTrackPhysicalBalanceTargets(
  fixed: Pick<
    AutoMovieEnginePhysicsTrackingTypes.IBalanceTargetsInput,
    "body" | "bound" | "settings" | "root"
  >,
): (
  input: Omit<
    AutoMovieEnginePhysicsTrackingTypes.IBalanceTargetsInput,
    "body" | "bound" | "settings" | "root" | "goals"
  >,
) => IAutoMovieResult<AutoMovieEnginePhysics.ITrackPhysicalBalanceTargetsResult, IAutoMoviePhysicalSimulationError, null> {
  /*
   * Balance owns a coherent support posture independently of optional Cartesian
   * endpoint actuators. Fitted interval poses and twists travel together; actual
   * stationary stance takes priority over an incompatible authored-root posture.
   */
  const { body, bound, settings, root: anchor }: typeof fixed = fixed;
  const { rate } = settings;
  const policy: NonNullable<
    IAutoMoviePhysicalSimulationInput.IBody["balance"]
  > = body.balance!;
  const at: number = bound.ids.indexOf(body.id);
  const posture: readonly string[] = bound.posture[at]!;
  const bones: readonly string[] = bound.bones[at]!;
  const carriers: readonly number[] = bound.carriers[at]!;
  const order: readonly number[] = bound.order[at]!.slice(1);
  const segments: readonly AutoMovieEngineXpbdBody[] = bound.segments[at]!;
  const base: AutoMovieEngineXpbdBody = segments[bound.order[at]![0]!]!;
  // A fresh fit restarts from the authored posture; a warm fit continues
  // the completed reference. The fit's own contract chooses between them.
  const nativeRate: number = rate * settings.substeps!;
  const tolerance: number = policy.targetTolerance ?? 0.001;
  const iterations: number = policy.iterations ?? 24;
  const maximumRootDrop: number = policy.maximumRootDrop ?? 0.15;
  const orderedJoints: IAutoMoviePhysicalJoint[] = order.map(
    (segment: number): IAutoMoviePhysicalJoint =>
      body.profile.joints[carriers[segment]!]!,
  );
  const descendants: (readonly string[])[] = order.map(
    (segment: number): readonly string[] => bound.descendants[at]![segment]!,
  );
  const postureJoints: IAutoMoviePhysicalJoint[] = posture
    .map(
      (bone: string): IAutoMoviePhysicalJoint | undefined =>
        body.profile.joints[carriers[bones.indexOf(bone)] ?? -1],
    )
    .flatMap(
      (
        joint: IAutoMoviePhysicalJoint | undefined,
      ): IAutoMoviePhysicalJoint[] => (joint === undefined ? [] : [joint]),
    );
  const limbs: readonly ITrackPhysicalBalanceTargetsLimb[] =
    policy.pattern.limbs.map((limb): ITrackPhysicalBalanceTargetsLimb => {
      // The limb's whole subtree from its first joint, parent before child.
      const proximal = bones.indexOf(limb.chain[0]!);
      const subtree = bound.descendants[at]![proximal] ?? [];
      const chain = orderedJoints.filter((joint) => subtree.includes(joint.child));
      return {
        limb,
        first: body.profile.joints.find(
          (joint: IAutoMoviePhysicalJoint): boolean =>
            joint.child === limb.chain[0],
        ),
        chain,
        compute: preparePhysicalSwingReferenceCompute(chain),
        pose: preparePhysicalSwingReferencePose({
          profile: body.profile,
          chain: limb.chain,
          ...(limb.localPoint ? { localPoint: limb.localPoint } : {}),
          iterations,
          tolerance,
        }),
        rigids: chain.length
          ? [chain[0]!.parent, ...chain.map((j) => j.child)].map((bone) => ({
              bone,
              rigid: segments[bones.indexOf(bone)]!,
            }))
          : [],
      };
    });
  const rebase: ReturnType<
    typeof prepareRebasePhysicalTargets
  > = prepareRebasePhysicalTargets(anchor.bone);
  const supportGoals: ReturnType<
    typeof AutoMovieEnginePhysicalRecoverySupportGoals.prepareCompute
  > = preparePhysicalRecoverySupportGoalsCompute(body, policy.pattern);
  const referenceOf: ReturnType<
    typeof AutoMovieEnginePhysicalBalance.prepareReference
  > = preparePhysicalBalanceReference({ body, rate });
  const planOf: ReturnType<
    typeof AutoMovieEnginePhysicalBalance.preparePlanTargets
  > = preparePhysicalBalancePlanTargets({
    profile: body.profile,
    pattern: policy.pattern,
    root: anchor.bone,
    floor: settings.floor,
    maximumRootDrop,
    iterations,
    tolerance,
  });
  const choose: ReturnType<
    typeof AutoMovieEnginePhysicalSupportFit.prepareChoose
  > = preparePhysicalSupportFitChoose({
    tolerance,
    joints: postureJoints,
  });
  return (
    input: Omit<
      AutoMovieEnginePhysicsTrackingTypes.IBalanceTargetsInput,
      "body" | "bound" | "settings" | "root" | "goals"
    >,
  ): IAutoMovieResult<AutoMovieEnginePhysics.ITrackPhysicalBalanceTargetsResult, IAutoMoviePhysicalSimulationError, null> => {
    const t: number = input.seconds;
    const frameTime: number = input.step / rate;
    let fittedInterval = bound.planned[at];
    let planned = fittedInterval?.plan;
    const revision: number = input.state.revision ?? 0;
    if (planned?.step !== input.step || planned.revision !== revision) {
      const previous: typeof planned = planned;
      const targets: Record<string, IAutoMovieRigidTransform> = {
        ...input.target.segments,
      };
      if (input.state.rootOffset)
      for (const [bone, pose] of Object.entries(targets))
        targets[bone] = {
          ...pose,
          position: add(
            pose.position,
            input.state.rootOffset,
          ),
        };
      const endpoints: Record<string, IAutoMovieVector3> =
      supportGoals(input.target, input.state, frameTime, input.path);
      const root: ITrackPhysicalBalanceTargetsRoot = {
        bone: anchor.bone,
        pose: { position: base.translation(), rotation: base.rotation() },
      };
      const reference: IAutoMoviePhysicalBalanceReference.IResult =
      referenceOf(
        {
          target: input.target,
          previous,
          step: input.step,
          start: (Math.round(t * nativeRate) - 1) / nativeRate,
        },
        fittedInterval?.sample,
      );
      const planted: string[] = input.planted.filter(
      (bone: string): boolean =>
        !input.target.unavailableSupports?.includes(bone),
    );
      function fit(
      seed?: Record<string, IAutoMovieRigidTransform>,
    ): ReturnType<typeof planOf> {
        return planOf({
          targets,
          seed,
          goals: endpoints,
          pose: root.pose,
          intent: targets[anchor.bone]!,
          planted,
        });
      }
    // A lifted swing keeps one joint-space reference, continuous through the
    // swing (design-4017-edge, S1): its fit is seeded from the previous one
    // alone, never restarted from the authored pose, whose solution, when
    // neither fit meets the tolerance, can win on residual one frame and
    // lose the next and throw the leg between two branches.
      const swings: IAutoMovieStepPlanner.IStep[] = physicalRecoverySwing(
      input.state,
    ).filter(
      (step: IAutoMovieStepPlanner.IStep): boolean =>
        !input.state.seating?.[step.bone],
    );
      const lifting: boolean = swings.length > 0;
      const warm: Record<string, IAutoMovieRigidTransform> | undefined = reference
      ? prepareWarmPhysicalSupportTargets({
          joints: orderedJoints,
          descendants,
          selected: posture,
          pattern: policy.pattern,
          planted,
          tolerance,
        })({
          targets,
          before: reference.before,
          previous: reference.completed,
        })
      : undefined;
      const candidates: IAutoMoviePlanPhysicalSupportTargets.IResult[] = [];
      for (const seed of [...(lifting && warm ? [] : [undefined]), ...(warm ? [warm] : [])]) {
        const attempt = fit(seed);
        if (!attempt.success) return { ...attempt, value: null };
        candidates.push(attempt.value);
      }
      const result: IAutoMoviePlanPhysicalSupportTargets.IResult = choose({
        candidates,
        reference: reference?.completed,
      });
      let chosen: Record<string, IAutoMovieRigidTransform> = result.targets;
    // Each lifted swing's chain is fitted to its foot's full pose, the path's
    // endpoint and the planned level attitude, from the previous reference
    // (`AutoMovieEnginePhysicalSwingReference.pose`), a diagonal pair's both alike.
      const swung: readonly (ITrackPhysicalBalanceTargetsLimb | undefined)[] =
      swings.map((step) =>
        limbs.find(({ limb }): boolean => limb.bone === step.bone),
      );
      for (const entry of warm ? limbs : []) {
        const { limb: liftedLimb, first: liftedJoint } = entry;
        if (
        swung.includes(entry) &&
        liftedJoint &&
        warm &&
        chosen[liftedJoint.parent] &&
        endpoints[liftedLimb.bone] &&
        targets[liftedLimb.bone]
      ) {
        const swing = entry.pose({
            base: chosen[liftedJoint.parent]!,
            seed: warm,
            authored: targets,
            goal: endpoints[liftedLimb.bone]!,
            rotation: targets[liftedLimb.bone]!.rotation,
        });
        if (!swing.success) return { ...swing, value: null };
        chosen = { ...chosen, ...swing.value.targets };
      }
      }
    // A lifted swing's chain starts its references where its joints stand at
    // lift-off and is drawn toward the fit over the fade
    // (`AutoMovieEnginePhysicalSwingReference`), so its joints' references do not jump; a
    // diagonal pair's chains each alike.
      let fitted: Record<string, IAutoMovieRigidTransform> = chosen;
      const fading: ITrackPhysicalBalanceTargetsFadingItem[] = [];
      for (const [index, swing] of swings.entries()) {
        const entry: ITrackPhysicalBalanceTargetsLimb | undefined =
        swung[index];
        const chain: IAutoMoviePhysicalJoint[] = entry?.chain ?? [];
        const ratio: number =
        chain.length > 0
          ? (frameTime - swing.start) /
            PHYSICAL_STANCE_BALANCE_FADE
          : 1;
        if (ratio >= 1 || !chosen[chain[0]!.parent]) continue;
        const actual: Record<string, IAutoMovieRigidTransform> =
        Object.create(null);
        for (const { bone, rigid } of entry!.rigids)
        actual[bone] = {
          position: rigid.translation(),
          rotation: rigid.rotation(),
        };
        fitted = {
        ...fitted,
        ...Object.fromEntries(
          entry!.compute({
            base: chosen[chain[0]!.parent]!,
            actual,
            fit: chosen,
            share: ratio,
          }).map(
            (
              pose: IAutoMovieRigidTransform,
              place: number,
            ): [string, IAutoMovieRigidTransform] => [chain[place]!.child, pose],
          ),
        ),
      };
        fading.push({ swing, chain, actual, compute: entry!.compute });
      }
      const interval: IAutoMoviePhysicalTargetInterval.IPlan = planPhysicalTargetInterval(
        {
          step: input.step,
          revision,
          time: t,
          rate,
          nativeRate,
          previous,
          initial: rebase(body.targets[input.step - 1]!.segments, root.pose),
          targets: fitted,
        },
        fittedInterval?.sample,
      );
      let from: typeof interval.from = interval.from;
      for (const { swing, chain, actual, compute } of fading)
      if (
        Math.abs(t - swing.start) < 0.5 / nativeRate &&
        from[chain[0]!.parent]
      )
        from = {
          ...from,
          ...Object.fromEntries(
            compute({
              base: from[chain[0]!.parent]!,
              actual,
              fit: actual,
              share: 0,
            }).map(
              (
                pose: IAutoMovieRigidTransform,
                place: number,
              ): [string, IAutoMovieRigidTransform] => [
                chain[place]!.child,
                pose,
              ],
            ),
          ),
        };
      planned = {
      ...interval,
      from,
      rootDrop: result.rootDrop,
      residuals: result.residuals,
      fromRootDrop:
        previous?.step === input.step
          ? previous.fromRootDrop +
            (previous.rootDrop - previous.fromRootDrop) *
              fittedInterval!.fraction(interval.start)
          : previous?.step === input.step - 1
            ? previous.rootDrop
            : 0,
    };
      fittedInterval = preparePhysicalTargetInterval(planned, rate);
    }
    const ratio: number = fittedInterval!.fraction(t);
    const from: number = planned.fromRootDrop;
    return { success: true, value: {
    planned: fittedInterval!,
    goals: fittedInterval!.sample(t),
    rootDrop: from + (planned.rootDrop - from) * ratio,
    rootDropVelocity:
      (planned.rootDrop - from) / (frameTime - planned.start),
    } };
  };
}
