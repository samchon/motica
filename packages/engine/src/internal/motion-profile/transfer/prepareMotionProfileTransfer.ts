import type {
  IAutoMovieResult,
  IAutoMovieMotionProfile,
} from "@automovie/interface";

import type { AutoMovieEngineMotionProfile } from "../../../motion/AutoMovieEngineMotionProfile";
import type { IKernelRefusal } from "../../motion-validation/IKernelRefusal";
import { createStationaryMotionProfileState } from "../closed-form/createStationaryMotionProfileState";
import { prepareRestMotionProfile } from "../closed-form/prepareRestMotionProfile";
import { prepareMovingMotionProfileTransfer } from "./prepareMovingMotionProfileTransfer";

/** Admit joint boundaries and synchronize the resolved transfer clocks. */
export function prepareMotionProfileTransfer(
  transfer: AutoMovieEngineMotionProfile.ITransfer,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionProfile.ITransferPlan, never>
  | IKernelRefusal<AutoMovieEngineMotionProfile.TransferRefusal> {
  const { start, duration, joints, synchronize = "time" } = transfer;
  if (joints.length === 0)
    return { success: false, type: "joints", axis: "joints", value: 0,
      feasible: { type: "range", minimum: 1, maximum: null, unit: "joints" },
      fix: "Supply at least one joint." };
  for (const [i, joint] of joints.entries()) {
    for (const cap of ["jerk", "acceleration", "rate"] as const) {
      if (joint[cap] <= 0)
        return { success: false, type: "state", axis: `joints[${i}].${cap}`,
          value: joint[cap], feasible: null, fix: "Supply a positive limit." };
    }
    for (const boundary of ["from", "to"] as const) {
      const state = joint[boundary];
      for (const quantity of ["rate", "acceleration"] as const) {
        if (Math.abs(state[quantity]) > joint[quantity])
          return { success: false, type: "state", axis: `joints[${i}].${boundary}`,
            value: state[quantity], feasible: { type: "range",
              minimum: -joint[quantity], maximum: joint[quantity],
              unit: quantity === "rate" ? "unit/s" : "unit/s²" },
            fix: `Reduce the boundary ${quantity}.` };
      }
      if (state.value < (joint.minimum ?? -Infinity) || state.value > (joint.maximum ?? Infinity))
        return { success: false, type: "bounds", axis: `joints[${i}]`, value: state.value,
          feasible: { type: "range", minimum: joint.minimum ?? null,
            maximum: joint.maximum ?? null, unit: "unit" }, fix: "Widen the joint range." };
    }
  }
  if (joints.some(({ from, to }) => from.rate || to.rate || from.acceleration || to.acceleration))
    return prepareMovingMotionProfileTransfer(transfer);
  const independent = joints.map((joint) =>
    prepareRestMotionProfile({
      type: "jerk-limited",
      start: 0,
      from: joint.from.value,
      to: joint.to.value,
      rate: joint.rate,
      acceleration: joint.acceleration,
      jerk: joint.jerk,
    }),
  );
  const displacement = joints.map((joint) => joint.to.value - joint.from.value);
  // Phase synchronization projects every moving joint's caps onto one unit path.
  const moving = joints.flatMap((joint, i) =>
    displacement[i] === 0
      ? []
      : [
          {
            rate: joint.rate / Math.abs(displacement[i]),
            acceleration: joint.acceleration / Math.abs(displacement[i]),
            jerk: joint.jerk / Math.abs(displacement[i]),
          },
        ],
  );
  const phase = synchronize === "phase" && moving.length > 0
    ? prepareRestMotionProfile({
        type: "jerk-limited",
        start: 0,
        from: 0,
        to: 1,
        rate: Math.min(...moving.map((limit) => limit.rate)),
        acceleration: Math.min(...moving.map((limit) => limit.acceleration)),
        jerk: Math.min(...moving.map((limit) => limit.jerk)),
      })
    : undefined;
  const minimum = phase?.end ?? Math.max(...independent.map((plan) => plan.end));
  if (duration !== undefined && duration < minimum)
    return { success: false, type: "duration", axis: "duration", value: duration,
      feasible: { type: "range", minimum, maximum: null, unit: "s" },
      fix: "Allow the minimum travel time." };
  const span = duration ?? minimum;
  const arrivals = independent.map((plan) => start + (synchronize === "none"
    ? Math.max(plan.end, duration ?? 0) : span));
  const readers = independent.map((plan, i) => {
    const basis = phase ?? plan;
    const interval = arrivals[i] - start;
    const scale = interval === 0 ? 0 : basis.end / interval;
    const offset = phase ? joints[i].from.value : 0;
    const gain = phase ? displacement[i] : 1;
    const begin = joints[i].from.value;
    const finish = joints[i].to.value;
    return (t: number): IAutoMovieMotionProfile.IState => {
      if (t <= start) return createStationaryMotionProfileState(begin);
      if (t >= start + interval) return createStationaryMotionProfileState(finish);
      const sample = basis.at((t - start) * scale);
      return {
        value: offset + gain * sample.value,
        rate: gain * scale * sample.rate,
        acceleration: gain * scale * scale * sample.acceleration,
      };
    };
  });
  return {
    success: true,
    value: {
      start,
      end: start + span,
      arrivals,
      at: (joint: number) => readers[joint],
    },
  };
}
