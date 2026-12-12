import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanHammerTurn,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanFoot } from "../../authoring/AutoMovieMotionHumanFoot";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { SIDES } from "../reference-frames/SIDES";
import type { IHammerTurnBeat } from "./IHammerTurnBeat";
import type { IHammerTurnPlan } from "./IHammerTurnPlan";

/** Lay out the beating and bearing sequence before fitting its support. */
export function planHammerTurn(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHammerTurn>,
): IAutoMovieResult<IHammerTurnPlan, IAutoMovieMotionError, null> {
  const p: IAutoMovieMotionHumanHammerTurn = context.params;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const count: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("turns.length", p.turns.length, {
    kind: "range", minimum: 1, maximum: null, unit: "",
  });
  if (!count.success) return count;
  const finish: string = p.release === true ? "release" : `turn${p.turns.length}`;
  const pivot: AutoMovieHumanSide = p.pivot;
  const step: AutoMovieHumanSide = pivot === "left" ? "right" : "left";
  let previous: number = p.windup.posture.yaw;
  const direction: number = Math.sign(p.turns[0]!.plant.posture.yaw - previous);
  const course: IHammerTurnBeat[] = [];
  for (const [index, turn] of p.turns.entries()) {
    const heel: string = index === 0 ? "heel" : `turn${index}`;
    const ball: string = `ball${index + 1}`;
    const plant: string = `plant${index + 1}`;
    const end: string = index < p.turns.length - 1 ? `turn${index + 1}` : finish;
    const total: number = turn.plant.posture.yaw - previous;
    const angles: readonly number[] = [previous, turn.heel.posture.yaw, turn.ball.posture.yaw, turn.plant.posture.yaw];
    if (
      total !== 360 * direction || direction === 0 ||
      angles.slice(1).some((yaw: number, i: number): boolean => {
        const increment: number = (yaw - angles[i]!) * direction;
        return increment <= 0 || increment >= 180;
      })
    )
      return refuseHumanMotion({
        kind: "parameter", axis: `turns[${index}]`, value: angles,
        reason: "the three successive keys must describe one whole turn in the same direction",
        fix: "use a 360-degree change in unwrapped yaw, with every key advancing less than half a turn",
      }, context.entry.time);
    previous = turn.plant.posture.yaw;
    course.push({ turn, heel, ball, plant, end });
  }
  const beats: (readonly [string, number])[] = [
    ["windup", p.windup.seconds],
    ...course.flatMap(({ turn, heel, ball, plant }): (readonly [string, number])[] => [
      [heel, turn.heel.seconds],
      [ball, turn.ball.seconds],
      [plant, turn.plant.seconds],
    ]),
    [finish, p.recovery.seconds],
  ];
  const timing: IAutoMovieMotionHumanPhases.IPhase[] = [];
  for (const [name, seconds] of beats) {
    const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(`${name}.seconds`, seconds, {
      kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
    });
    if (!admitted.success) return admitted;
    timing.push({ name, length: admitted.value, fixed: true });
  }
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, { phases: timing });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  const value: IHammerTurnPlan = {
    phases,
    support: {
      phases,
      contacts: [
        ...SIDES.map((side: AutoMovieHumanSide): IAutoMovieMotionHumanBase.ISupportContact<string> =>
          ({ ...AutoMovieMotionHumanFoot.entryContact(context, side), end: "heel" })),
        ...course.flatMap(({ turn, heel, ball, plant, end }): IAutoMovieMotionHumanBase.ISupportContact<string>[] => [
          { effector: { type: "foot", side: pivot, point: "heel" }, target: turn.heel.target, kind: "pivot", start: heel, end: ball },
          { effector: { type: "foot", side: pivot, point: "ball" }, target: turn.ball.target, kind: "pivot", start: ball, end: end === finish ? "end" : end },
          { effector: { type: "foot", side: step, point: "sole" }, target: turn.plant.target, start: plant, end: end === finish ? "end" : end },
        ]),
      ],
      keys: [
        { time: "heel", posture: p.windup.posture },
        ...course.flatMap(({ turn, ball, plant, end }): IAutoMovieMotionHumanBase.ISupportKey<string>[] => [
          { time: ball, posture: turn.heel.posture, stop: false },
          { time: plant, posture: turn.ball.posture, stop: false },
          { time: end, posture: turn.plant.posture, stop: false },
        ]),
        { time: "end", posture: p.recovery.posture },
      ],
      balance: "free",
      ends: "standing",
    },
    decisive: finish,
  };
  return { ...clock, value };
}
