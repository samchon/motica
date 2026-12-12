import type { AutoMovieEngineMotionKeyCurve } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGymMachine,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { prepareMachineRide } from "./prepareMachineRide";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";

/** Drive the machine's two sliders on one catch, drive, finish and recovery clock. */
export function prepareMachineRowing(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGymMachine.IRowing>,
): ReturnType<typeof prepareMachineRide> {
  const { count, ready, legs, pull, handsAway, recover, seat, hands, seatTravel, handleTravel, seatStroke, handleStroke } = context.params;
  const measures: readonly (readonly [string, number, number, string])[] = [
    ...Object.entries({ ready, legs, pull, handsAway, recover }).map(
      ([name, seconds]: [string, number]): readonly [string, number, number, string] => [name, seconds, 0, "s"],
    ),
    ["seatStroke", seatStroke, 0, "m"],
    ["handleStroke", handleStroke, seatStroke, "m"],
  ];
  for (const [axis, value, minimum, unit] of measures) {
    const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, {
      kind: "range", minimum, maximum: null, unit, open: "minimum",
    });
    if (!admitted.success) return humanValidationFailure(context, admitted.errors);
  }
  if (seatTravel === handleTravel)
    return humanValidationFailure(context, [{
      kind: "affordance", axis: "handleTravel", value: handleTravel,
      reason: "the handle and seat use separate slides",
      fix: "name the independent seat and handle axes on the ergometer",
    }]);
  const quantity: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("count", count, {
    kind: "range", minimum: 1, maximum: null, unit: "", whole: true,
  });
  if (!quantity.success) return humanValidationFailure(context, quantity.errors);
  const reps: number[] = Array.from({ length: quantity.value }, (_, index: number): number => index + 1);
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "acquire", length: ready, fixed: true },
      { name: "ready", length: 0, fixed: true },
      ...reps.flatMap((n: number): IAutoMovieMotionHumanPhases.IPhase[] => [
        { name: `catch${n}`, length: legs, fixed: true },
        { name: `legsEnd${n}`, length: pull, fixed: true },
        { name: `finish${n}`, length: handsAway, fixed: true },
        { name: `handsAway${n}`, length: recover, fixed: true },
      ]),
      { name: "returned", length: 0, fixed: true },
    ],
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  function curve(stroke: number, pulled: number): AutoMovieEngineMotionKeyCurve.IKey[] {
    return [
      { type: "stop", time: 0, value: 0 },
      { type: "stop", time: ready, value: 0 },
      ...reps.flatMap((n: number): AutoMovieEngineMotionKeyCurve.IKey[] => [
        { type: "stop", time: phases.time(`legsEnd${n}`), value: seatStroke },
        { type: "stop", time: phases.time(`finish${n}`), value: stroke },
        { type: "stop", time: phases.time(`handsAway${n}`), value: pulled },
        { type: "stop", time: n === count ? phases.end : phases.time(`catch${n + 1}`), value: 0 },
      ]),
    ];
  }
  const motion: ReturnType<typeof prepareMachineRide> = prepareMachineRide(context, context.params, phases, [
    { id: seatTravel, kind: "slider", keys: curve(seatStroke, seatStroke), followers: [seat] },
    { id: handleTravel, kind: "slider", keys: curve(handleStroke, seatStroke), followers: [hands.left, hands.right] },
  ], `finish${count}`);
  return clock.warnings === undefined ? motion : { ...motion, warnings: [...clock.warnings, ...(motion.warnings ?? [])] };
}
