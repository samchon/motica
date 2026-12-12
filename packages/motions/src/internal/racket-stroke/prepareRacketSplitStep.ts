import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanRacket,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanFoot } from "../../authoring/AutoMovieMotionHumanFoot";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { admitHumanEntryHeld } from "../action-entry/requireHumanEntryHeld";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Fit both plants around a split step's airborne change of stance. */
export function prepareRacketSplitStep(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRacket.IParams>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const p: IAutoMovieMotionHumanRacket.IParams = context.params;
  const split: IAutoMovieMotionHumanRacket.ISplitStep | undefined = p.split;
  if (split === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "split",
      value: split,
      reason: "the split step needs its landing width and the push and reception keys",
      fix: "give the authored split setup for this actor",
    }, context.entry.time);
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const beats: [string, keyof Pick<IAutoMovieMotionHumanRacket.ISplitStep, "dip" | "takeoff" | "flight" | "absorb" | "settle">][] = [
    ["gather", "dip"], ["dip", "takeoff"], ["takeoff", "flight"],
    ["touchdown", "absorb"], ["absorbed", "settle"],
  ];
  const timing: IAutoMovieMotionHumanPhases.IPhase[] = [];
  for (const [name, key] of beats) {
    const bound: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(`split.${key}.seconds`, split[key].seconds, {
      kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
    });
    if (!bound.success) return bound;
    timing.push({ name, length: bound.value, fixed: true, event: name === "takeoff" || name === "touchdown" });
  }
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, { phases: timing });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  const prepared: ReturnType<typeof prepareHumanSupportedAction> = prepareHumanSupportedAction(
    context,
    phases,
    AutoMovieMotionHumanBase.support(context, {
      phases,
      keys: [
        { time: "dip", posture: split.dip.posture },
        { time: "takeoff", posture: split.takeoff.posture },
        { time: "touchdown", posture: split.flight.posture },
        { time: "absorbed", posture: split.absorb.posture },
        { time: "end", posture: split.settle.posture },
      ],
      flights: [{ start: "takeoff", end: "touchdown" }],
      contacts: (["left", "right"] as const).flatMap(
        (side): IAutoMovieMotionHumanBase.ISupportContact<string>[] => [
          { ...AutoMovieMotionHumanFoot.entryContact(context, side), end: "takeoff" },
          { effector: { type: "foot", point: "sole", side }, target: split.feet[side], start: "touchdown" },
        ],
      ),
      balance: "free",
      ends: "standing",
    }),
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => {
      let carry: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry<string>> | undefined;
      if (p.implement !== undefined) {
        const held: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, {
          prop: p.implement,
          ...(p.hand === undefined ? {} : { side: p.hand }),
          axis: "implement",
        });
        if (!held.success) return held;
        const lead: AutoMovieHumanSide = held.value;
        carry = AutoMovieMotionHumanCustody.prepareCarry(context, {
          phases,
          prop: p.implement,
          sides: [lead],
          start: "start",
          end: "end",
        });
      }
      return AutoMovieMotionHumanAuthoring.prepareResult(context, {
        family: "racket",
        phases,
        base,
        parts: carry === undefined ? [] : [carry],
        decisive: "touchdown",
      });
    },
  );
  return clock.warnings === undefined ? prepared : {
    ...prepared,
    warnings: [...clock.warnings, ...(prepared.warnings ?? [])],
  };
}
