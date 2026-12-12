import type { IAutoMovieConstraintError, IAutoMovieErrorRange, IAutoMovieResult } from "@automovie/interface";

import type { IArticulatedJoint } from "./IArticulatedJoint";
import type { IPreparedArticulation } from "./IPreparedArticulation";
import type { ITravelCoupling } from "./ITravelCoupling";
import type { ITravelJoint } from "./ITravelJoint";
import type { ITravels } from "./ITravels";
import { prepareApplyCoupling } from "./prepareApplyCoupling";
import { prepareInvertCoupling } from "./prepareInvertCoupling";

/**
 * Prepare every one-axis joint's value: given travels first, reversible followers
 * turned into their leaders' values in the order the caller gave them, then
 * couplings in dependency order, and every value checked against its limit. A
 * follower named without a reversible coupling, or a leader given and derived
 * differently, is refused.
 */
export function prepareResolveTravels<Bone extends string>(
  resolution: readonly number[],
  ordered: readonly IPreparedArticulation<Bone>[],
  names: readonly Bone[],
  leaders: readonly number[],
  holders: readonly number[],
): ITravels {
  const joints: readonly ITravelJoint[] = resolution.flatMap(
    (at: number): ITravelJoint[] => {
      const joint: IArticulatedJoint = ordered[at]!.joint;
      if (joint.type === "fixed" || joint.type === "spherical") return [];
      return [
        {
          at,
          limit: joint.limit,
          unit: joint.type === "prismatic" ? "m" : "degrees",
          coupling:
            joint.coupling === null
              ? null
              : {
                  leader: leaders[at]!,
                  apply: prepareApplyCoupling(joint.coupling),
                  invert:
                    joint.coupling.reversible === true
                      ? prepareInvertCoupling(joint.coupling, travelPath(at))
                      : null,
                },
          interlock:
            joint.interlock === null
              ? null
              : {
                  at: holders[at]!,
                  by: joint.interlock.by,
                  free: joint.interlock.free,
                },
        },
      ];
    },
  );
  const placed: (ITravelJoint | undefined)[] = [];
  for (const joint of joints) placed[joint.at] = joint;
  return (
    travels: readonly (number | undefined)[],
    order: readonly number[],
  ): ReturnType<ITravels> => {
    const given: (number | undefined)[] = [...travels];
    for (const at of order) {
      const coupling: ITravelCoupling | null = placed[at]!.coupling;
      if (coupling === null) continue;
      if (coupling.invert === null)
        return refuse(at, travels[at], "type",
          `Articulated ${names[at]} is coupled and cannot be set directly`,
          "Set the leader or use a reversible follower.",
        );
      const inverted: ReturnType<typeof coupling.invert> = coupling.invert(travels[at]!);
      if (!inverted.success) return inverted;
      const derived: number = inverted.value;
      const known: number | undefined = given[coupling.leader];
      if (
        known !== undefined &&
        known !== derived &&
        travels[coupling.leader] !== undefined
      )
        return refuse(at, travels[at], "type",
          `Articulated ${names[at]} and its leader ${names[coupling.leader]} conflict`,
          "Give the joint and leader consistent values.",
        );
      given[coupling.leader] = derived;
    }
    const values: (number | undefined)[] = [];
    for (const { at, limit, coupling, unit } of joints) {
      const value: number =
        coupling === null
          ? (given[at] ?? 0)
          : coupling.apply(values[coupling.leader]!);
      if (limit !== null && (value < limit.min || value > limit.max))
        return refuse(at, value, "range",
          `Articulated ${names[at]} value ${value} violates its declared range [${limit.min}, ${limit.max}]`,
          "Set the joint within its declared travel range.",
          { kind: "range", minimum: limit.min, maximum: limit.max, unit },
        );
      values[at] = value;
    }
    // An interlocked joint moves only while its holder lies in its free range.
    for (const { at, interlock } of joints) {
      if (interlock === null || values[at] === 0) continue;
      const held: number = values[interlock.at] ?? 0;
      if (held < interlock.free.min || held > interlock.free.max)
        return refuse(interlock.at, held, "range",
          `Articulated ${names[at]} is locked: ${interlock.by} at ${held} lies outside its free range [${interlock.free.min}, ${interlock.free.max}]`,
          "Move the holder into its free range before moving the interlocked joint.",
          { kind: "range", minimum: interlock.free.min, maximum: interlock.free.max, unit: placed[interlock.at]!.unit },
        );
    }
    return { success: true, value: values };
  };

  function travelPath(at: number): string {
    return "$input.travels[" + JSON.stringify(names[at]) + "]";
  }

  function refuse(at: number, value: unknown, kind: IAutoMovieConstraintError["kind"], reason: string, fix: string, feasible?: IAutoMovieErrorRange): IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
    return { success: false, value: null, errors: [{
      domain: "constraint", kind, severity: "error", path: travelPath(at),
      value, reason, fix, expected: fix, ...(feasible === undefined ? {} : { feasible }),
    }] };
  }
}
