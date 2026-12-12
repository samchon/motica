import type {
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMoviePoses,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieEnginePhysicalTracking } from "../../physics/AutoMovieEnginePhysicalTracking";
import type { IAutoMovieEnginePhysicalBinding } from "../../physics/IAutoMovieEnginePhysicalBinding";
import { preparePhysicalContactBindingAdmission } from "../physical-contact-targets/preparePhysicalContactBindingAdmission";
import { reportPhysicalCoupledTargetError } from "../physical-coupled-targets-error/reportPhysicalCoupledTargetError";
import { planPhysicalTargetInterval } from "../physical-target-interval/planPhysicalTargetInterval";
import { preparePhysicalTargetInterval } from "../physical-target-interval/preparePhysicalTargetInterval";
import type { ICoupledTargetSlot } from "./ICoupledTargetSlot";
import type { ICoupledTargetStepMember } from "./ICoupledTargetStepMember";
import type { IPhysicalContactTrackingBody } from "./IPhysicalContactTrackingBody";
import type { ITrackPhysicalCoupledTargetsMember } from "./ITrackPhysicalCoupledTargetsMember";
import type { ITrackPhysicalCoupledTargetsMoment } from "./ITrackPhysicalCoupledTargetsMoment";
import type { TrackPhysicalCoupledTargetsBody } from "./TrackPhysicalCoupledTargetsBody";
import type { TrackPhysicalCoupledTargetsTarget } from "./TrackPhysicalCoupledTargetsTarget";
import { prepareFitPhysicalCoupledTargetGroup } from "./prepareFitPhysicalCoupledTargetGroup";

/**
 * Fit coupled targets against one scene snapshot per substep.
 *
 * Publish the interval plans after the shared fit converges.
 */
export function prepareTrackPhysicalCoupledTargets(
  input: IAutoMoviePhysicalSimulationInput.IInput,
  bound: IAutoMovieEnginePhysicalBinding,
  preparedBodies: readonly IPhysicalContactTrackingBody[],
): (bodyIndex: number, moment: ITrackPhysicalCoupledTargetsMoment) => IAutoMovieResult<null, IAutoMoviePhysicalCoupledTargetError> {
  const nativeRate: number = input.rate * input.substeps!;
  const floor: number = input.floor - input.contactTolerance!;
  const schedule: IAutoMovieEnginePhysicalBinding.ICoupledTargetSchedule =
    bound.coupling?.schedule ?? [];
  const admission: ReturnType<typeof preparePhysicalContactBindingAdmission> =
    preparePhysicalContactBindingAdmission(input.bodies);
  const slots = schedule.map((groups, step) => {
    const byBody: (ICoupledTargetSlot | undefined)[] = [];
    for (const [position, group] of (groups ?? []).entries()) {
      const members = group.bodies.map((member): ICoupledTargetStepMember => ({
        ...preparedBodies[bound.ids.indexOf(member.id)]!,
        target: member.targets[step]!,
      }));
      const slot: ICoupledTargetSlot = {
        group,
        position,
        time: step / input.rate,
        members,
        fit: prepareFitPhysicalCoupledTargetGroup(
          group,
          { scene: input, geometry: bound.geometry!, floor },
          admission,
        ),
      };
      for (const member of members)
        if (byBody[member.index] === undefined) byBody[member.index] = slot;
    }
    return byBody;
  });
  const completed: IAutoMovieResult.ISuccess<null, IAutoMoviePhysicalCoupledTargetError> = { success: true, value: null };
  return (bodyIndex, moment): IAutoMovieResult<null, IAutoMoviePhysicalCoupledTargetError> => {
    const { step, t } = moment;
    const body = input.bodies[bodyIndex]!;
    const label: string = moment.target.coupledGroup!;
    const slot: ICoupledTargetSlot | undefined = slots[step]?.[bodyIndex];
    if (slot === undefined || slot.group.group !== label)
      return { success: false, value: null, errors: [reportPhysicalCoupledTargetError({
        step,
        group: label,
        members: [body.id],
        kind: "refused",
        reason: "declaration",
        detail: "The frame requires an admitted coupled target group.",
      }, t)] };

    // Every member reads the caller's snapshot, with authored roots in place.
    const actual: Record<string, IAutoMoviePoses> = { ...moment.scene };
    const members: ITrackPhysicalCoupledTargetsMember[] = [];
    for (const prepared of slot.members) {
      const member: TrackPhysicalCoupledTargetsBody = prepared.body;
      let target: TrackPhysicalCoupledTargetsTarget = moment.target;
      if (member !== body) {
        const before: boolean = bound.contactReleased[prepared.index] === true;
        const sampled: ReturnType<
          ReturnType<
            typeof AutoMovieEnginePhysicalTracking.prepareSampleTarget
          >
        > = prepared.sample(
          prepared.target,
          moment.contacts,
          t,
          before,
        );
        if (sampled.released && !before) {
          bound.contactReleased[prepared.index] = true;
          bound.contactReleaseOrder.push(prepared.index);
        }
        target = sampled.target;
      }
      const revision: number =
        member === body
          ? moment.revision
          : (moment.recovery[member.id]?.revision ?? 0);
      const seed = prepared.seed(target, step, revision, moment.scene);
      if (!seed.success)
        return {
          success: false,
          value: null,
          errors: [reportPhysicalCoupledTargetError({
            step, group: slot.group.group, members: slot.group.members,
            kind: "refused", reason: "poses",
            detail: seed.errors.map((error) => error.reason).join("; "),
          }, t)],
        };
      members.push({
        body: member,
        prepared,
        target,
        revision,
        seed: seed.value,
      });
    }
    for (const member of members) actual[member.body.id] = member.seed.actual;
    const result: ReturnType<ReturnType<typeof prepareFitPhysicalCoupledTargetGroup>> =
      slot.fit({
        actual,
        members: members.map(
          (
            member: (typeof members)[number],
          ): Parameters<
            ReturnType<typeof prepareFitPhysicalCoupledTargetGroup>
          >[0]["members"][number] => ({
            body: member.body.id,
            target: { ...member.target, segments: member.seed.targets },
            supports: member.prepared.supports(
              member.target,
              slot.time,
              step,
              moment.recovery[member.body.id],
            ),
          }),
        ),
      }, t);
    if (!result.success) return result;
    const fit = result.value;

    // Publish only after the whole group converged.
    for (const member of members) {
      const at: number = member.prepared.index;
      const previous = bound.contactTargets[at];
      const next = planPhysicalTargetInterval(
        {
          step,
          revision: member.revision,
          time: t,
          rate: input.rate,
          nativeRate,
          previous: previous?.plan,
          initial: member.seed.initial,
          targets: fit.targets[member.body.id]!,
        },
        previous?.sample,
      );
      bound.contactTargets[at] = preparePhysicalTargetInterval(next, input.rate);
    }
    const { fits } = bound.coupling!;
    if (fits[step] === undefined) fits[step] = [];
    fits[step][slot.position] = fit.report;
    return completed;
  };
}
