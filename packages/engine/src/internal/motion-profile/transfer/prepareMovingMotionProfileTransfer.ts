import type {
  IAutoMovieResult,
  IAutoMovieMotionProfile,
} from "@automovie/interface";

import type { AutoMovieEngineMotionProfile } from "../../../motion/AutoMovieEngineMotionProfile";
import type { IKernelRefusal } from "../../motion-validation/IKernelRefusal";
import type { IMotionProfileTransferBlock } from "./IMotionProfileTransferBlock";
import { prepareMotionTransferAtDuration } from "./prepareMotionTransferAtDuration";
import { prepareMotionTransferBlock } from "./prepareMotionTransferBlock";
import { refuseMotionTransferBounds } from "./refuseMotionTransferBounds";
import { synchronizeMotionTransferTime } from "./synchronizeMotionTransferTime";

/** Synchronize jerk sections without stretching the prescribed boundary derivatives. */
export function prepareMovingMotionProfileTransfer(input: AutoMovieEngineMotionProfile.ITransfer):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionProfile.ITransferPlan, never>
  | IKernelRefusal<AutoMovieEngineMotionProfile.TransferRefusal> {
  const { joints, start, synchronize = "time", duration } = input;
  const insufficient = (value: number, minimum?: number): IKernelRefusal<"duration"> => ({
    success: false,
    type: "duration",
    axis: "duration",
    value,
    feasible: minimum === undefined
      ? null
      : { type: "range", minimum, maximum: null, unit: "s" },
    fix: "Allow a feasible transfer duration.",
  });
  if (synchronize === "phase") {
    const vectors = joints.map(({ from, to }) => [
      to.value - from.value,
      from.rate,
      to.rate,
      from.acceleration,
      to.acceleration,
    ]);
    const reference = vectors.findIndex((vector) =>
      vector.some((v) => v !== 0),
    );
    const axis = vectors[reference];
    const component = axis.indexOf(
      axis.reduce((a, b) => Math.abs(a) > Math.abs(b) ? a : b),
    );
    const gains = vectors.map((vector) => vector[component] / axis[component]);
    if (vectors.some((vector, i) => vector.some((v, k) =>
      Math.abs(v - gains[i] * axis[k]) > 1e-12 * Math.max(1, Math.abs(v)))))
      return { success: false, type: "phase", axis: "synchronize", value: reference,
        feasible: null, fix: "Use time synchronization for noncollinear boundaries." };
    const cap = (key: "rate" | "acceleration" | "jerk") => Math.min(...joints.map(
      (joint, i) => gains[i] === 0 ? Infinity : joint[key] / Math.abs(gains[i])));
    const source = joints[reference];
    const combined = {
      ...source,
      from: { ...source.from, value: 0 },
      to: { ...source.to, value: axis[0] },
      rate: cap("rate"),
      acceleration: cap("acceleration"),
      jerk: cap("jerk"),
    };
    const block = prepareMotionTransferBlock(combined);
    if (!block || (duration !== undefined && duration < block.fastest.end))
      return insufficient(duration ?? 0, block?.fastest.end);
    const interval = synchronizeMotionTransferTime([block], duration ?? 0);
    const plan = prepareMotionTransferAtDuration(combined, block, interval);
    if (!plan) return insufficient(interval);
    const origins = joints.map((joint) => joint.from.value);
    for (const [i, joint] of joints.entries()) {
      const a = origins[i] + gains[i] * plan.minimum;
      const b = origins[i] + gains[i] * plan.maximum;
      const failure = refuseMotionTransferBounds(
        joint,
        i,
        Math.min(a, b),
        Math.max(a, b),
      );
      if (failure) return failure;
    }
    const end = start + plan.end;
    const from = joints.map((joint) => ({ ...joint.from }));
    const to = joints.map((joint) => ({ ...joint.to }));
    return {
      success: true,
      value: {
        start,
        end,
        arrivals: joints.map(() => end),
        at: (i) => (t) => {
          if (t <= start) return { ...from[i] };
          if (t >= end) return { ...to[i] };
          const s = plan.at(t - start);
          return {
            value: origins[i] + gains[i] * s.value,
            rate: gains[i] * s.rate,
            acceleration: gains[i] * s.acceleration,
          };
        },
      },
    };
  }
  const independent: IMotionProfileTransferBlock[] = [];
  for (const joint of joints) {
    const block = prepareMotionTransferBlock(joint);
    if (!block) return insufficient(duration ?? 0);
    independent.push(block);
  }
  const minimum = Math.max(...independent.map((block) => block.fastest.end));
  if (duration !== undefined && duration < minimum) return insufficient(duration, minimum);
  const common = synchronize === "time"
    ? synchronizeMotionTransferTime(independent, duration ?? minimum)
    : undefined;
  const arrivals: number[] = [];
  const readers: Array<(t: number) => IAutoMovieMotionProfile.IState> = [];
  for (const [i, joint] of joints.entries()) {
    const block = independent[i];
    const interval = common ?? synchronizeMotionTransferTime([block], duration ?? 0);
    const plan = prepareMotionTransferAtDuration(joint, block, interval);
    if (!plan) return insufficient(interval);
    const failure = refuseMotionTransferBounds(
      joint,
      i,
      plan.minimum,
      plan.maximum,
    );
    if (failure) return failure;
    const arrival = start + interval;
    arrivals.push(arrival);
    readers.push((t) => plan.at(t >= arrival ? interval : t - start));
  }
  return {
    success: true,
    value: {
      start,
      end: Math.max(...arrivals),
      arrivals,
      at: (i) => readers[i],
    },
  };
}
