import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanThighTrap,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanFoot } from "../../authoring/AutoMovieMotionHumanFoot";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import type { IThighTrapPlan } from "./IThighTrapPlan";

/** Lay out the two soles and front thigh contact on the reception clock. */
export function planThighTrap(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanThighTrap>,
): IAutoMovieResult<IThighTrapPlan, IAutoMovieMotionError, null> {
  const p: IAutoMovieMotionHumanThighTrap = context.params;
  const admittedShare: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("share", p.share, {
    kind: "range", minimum: 0, maximum: 1, open: "both", unit: "",
  });
  if (!admittedShare.success) return admittedShare;
  const share: number = admittedShare.value;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const support: AutoMovieHumanSide = p.side === "left" ? "right" : "left";
  const beats: ([string, string, keyof Pick<IAutoMovieMotionHumanThighTrap, "gather" | "lift" | "receive" | "lower" | "settle">])[] = [
    ["prepare", "lift", "gather"],
    ["lift", "raised", "lift"],
    ["raised", "trap", "receive"],
    ["trap", "feetDown", "lower"],
    ["feetDown", "end", "settle"],
  ];
  const timing: IAutoMovieMotionHumanPhases.IPhase[] = [];
  for (const [name, , key] of beats) {
    const bound: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(`${key}.seconds`, p[key].seconds, {
      kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
    });
    if (!bound.success) return bound;
    timing.push({ name, length: bound.value, fixed: true, event: name === "trap" });
  }
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, { phases: timing });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  const receiving: ReturnType<typeof AutoMovieMotionHumanFoot.entryContact> = AutoMovieMotionHumanFoot.entryContact(context, p.side);
  const value: IThighTrapPlan = {
    phases,
    support: {
      phases,
      contacts: [
        AutoMovieMotionHumanFoot.entryContact(context, support),
        { ...receiving, end: "lift" },
        { ...receiving, start: "feetDown" },
      ],
      keys: beats.map(([, time, key]) => ({ time, posture: p[key].posture })),
      balance: "static",
      ends: "standing",
    },
    strike: {
      phases,
      prop: p.ball,
      effector: { type: "segment", link: `${p.side}UpperLeg`, share, face: "front" },
      time: "trap",
      aim: { type: "deflect", restitution: 0 },
      contact: "sphere",
    },
  };
  return { ...clock, value };
}
