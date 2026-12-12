import type { AutoMovieEngineMotionKeyCurve } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGymMachine,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { prepareMachineRide } from "./prepareMachineRide";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

/** Count complete turns of the actual crank. */
export function prepareCycling(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGymMachine.ICycling>,
): ReturnType<typeof prepareMachineRide> {
  const { count, period, ready, crank, feet } = context.params;
  for (const [axis, seconds] of Object.entries({ period, ready })) {
    const duration: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, seconds, {
      kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
    });
    if (!duration.success) return humanValidationFailure(context, duration.errors);
  }
  const quantity: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("count", count, {
    kind: "range", minimum: 1, maximum: null, unit: "", whole: true,
  });
  if (!quantity.success) return humanValidationFailure(context, quantity.errors);
  const reps: number[] = Array.from({ length: quantity.value }, (_, index: number): number => index + 1);
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "acquire", length: ready, fixed: true },
      { name: "ready", length: 0, fixed: true },
      ...reps.map((n: number): IAutoMovieMotionHumanPhases.IPhase => ({
        name: `drive${n}`, length: period, fixed: true,
      })),
      { name: "pedalled", length: 0, fixed: true },
    ],
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  const keys: AutoMovieEngineMotionKeyCurve.IKey[] = [
    { type: "stop", time: 0, value: 0 },
    { type: "stop", time: ready, value: 0 },
    ...reps.map((n: number): AutoMovieEngineMotionKeyCurve.IKey => ({
      type: n === count ? "stop" : "pass",
      time: n === count ? phases.end : phases.time(`drive${n + 1}`),
      value: 360 * n,
    })),
  ];
  const motion: ReturnType<typeof prepareMachineRide> = prepareMachineRide(context, context.params, phases, [{
    id: crank, kind: "crank", keys, followers: [feet.left, feet.right],
  }], "pedalled");
  return clock.warnings === undefined ? motion : { ...motion, warnings: [...clock.warnings, ...(motion.warnings ?? [])] };
}
