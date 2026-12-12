import type { IAutoMoviePhysicalCoupledTargetError, IAutoMoviePhysicalSimulationInput, IAutoMovieResult } from "@automovie/interface";

import type { IAutoMovieEnginePhysicalBinding } from "../../physics/IAutoMovieEnginePhysicalBinding";
import { reportPhysicalCoupledTargetError } from "../physical-coupled-targets-error/reportPhysicalCoupledTargetError";
import { compareCodeUnits } from "../text-order/compareCodeUnits";
import type { IPhysicalCoupledTargetScheduleDeclaredGroup } from "./IPhysicalCoupledTargetScheduleDeclaredGroup";
import { admitPhysicalCoupledTargetScheduleGroup } from "./admitPhysicalCoupledTargetScheduleGroup";

/**
 * Admit explicit coupled groups on top of the already admitted individual
 * motion inputs. Returns undefined when no output interval requested a group.
 */
export function preparePhysicalCoupledTargetSchedule(
  input: IAutoMoviePhysicalSimulationInput.IInput,
): IAutoMovieResult<IAutoMovieEnginePhysicalBinding.ICoupledTargetSchedule | undefined, IAutoMoviePhysicalCoupledTargetError, null> {
  const end: number = Math.round(input.duration * input.rate);
  const steps: (IPhysicalCoupledTargetScheduleDeclaredGroup[] | undefined)[] = [];
  for (const body of input.bodies)
    for (const [step, target] of body.targets.entries()) {
      const label: string | undefined = target.coupledGroup;
      if (label === undefined) continue;
      if (step < 1 || step > end || step > input.maximumSteps)
        return { success: false, value: null, errors: [reportPhysicalCoupledTargetError({
          step,
          group: label,
          members: [body.id],
          kind: "refused",
          reason: "declaration",
          detail:
            "Expected a coupled group on a positive admitted output step.",
        }, step / input.rate)] };
      if (body.mode.kind !== "kinematic" && target.strength === 0)
        return { success: false, value: null, errors: [reportPhysicalCoupledTargetError({
          step,
          group: label,
          members: [body.id],
          kind: "refused",
          reason: "membership",
          detail: "An inactive native target cannot request a coupled fit.",
        }, step / input.rate)] };
      // The authored label resolves once to the step's group.
      const groups: IPhysicalCoupledTargetScheduleDeclaredGroup[] = steps[step] ?? [];
      const declared: IPhysicalCoupledTargetScheduleDeclaredGroup | undefined = groups.find(
        (group: IPhysicalCoupledTargetScheduleDeclaredGroup): boolean => group.label === label,
      );
      steps[step] =
        declared === undefined
          ? [...groups, { label, bodies: [body] }]
          : groups.map((group: IPhysicalCoupledTargetScheduleDeclaredGroup): IPhysicalCoupledTargetScheduleDeclaredGroup =>
              group === declared
                ? { label, bodies: [...group.bodies, body] }
                : group,
            );
    }
  if (steps.length === 0) return { success: true, value: undefined };

  const schedule: (IAutoMovieEnginePhysicalBinding.ICoupledTargetGroup[] | undefined)[] =
    new Array(steps.length);
  for (const [step, groups] of steps.entries()) {
    if (groups === undefined) continue;
    groups.sort((a, b): number => compareCodeUnits(a.label, b.label));
    const admitted: IAutoMovieEnginePhysicalBinding.ICoupledTargetGroup[] = [];
    const filmTime: number = step / input.rate;
    for (const { label, bodies } of groups) {
      const result = admitPhysicalCoupledTargetScheduleGroup(step, label, bodies, filmTime);
      if (!result.success) return result;
      admitted.push(result.value);
    }
    schedule[step] = admitted;
  }
  return { success: true, value: schedule };
}
