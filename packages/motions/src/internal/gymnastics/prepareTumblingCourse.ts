import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanGymnastics,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanFoot } from "../../authoring/AutoMovieMotionHumanFoot";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { UP } from "../reference-frames/UP";

/** Lay each tumbling skill's contact order, flights and keyed poses on one clock. */
export function prepareTumblingCourse(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGymnastics.Tumble>,
): ReturnType<typeof prepareHumanSupportedAction> {
  type Cue =
    | "kick"
    | "handsDown"
    | "inverted"
    | "firstHandUp"
    | "release"
    | "firstFootDown"
    | "feetDown"
    | "relax";
  type Phase = Cue | "approach";
  const planted: IAutoMovieResult<readonly AutoMovieHumanSide[], IAutoMovieMotionError, null> =
    admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const p: IAutoMovieMotionHumanGymnastics.Tumble = context.params;
  if (AutoMovieEngineQuaternion.rotateVectorY(
    AutoMovieMotionHumanPose.heading(p.inverted.posture),
    UP,
  ) >= 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "inverted.posture",
      value: p.inverted.posture,
      reason: "the two-palm key must turn the athlete upside down",
      fix: "author an inverted pose reached on both palms",
    }, context.offset, context.entry.posture.root);
  const vault: boolean = p.kind === "handspringVault";
  const sideways: boolean = p.kind === "cartwheel" || p.kind === "roundOff";
  const lead: AutoMovieHumanSide = p.kind === "handspringVault" ? "left" : p.lead;
  const trail: AutoMovieHumanSide = lead === "left" ? "right" : "left";
  const beats: readonly (readonly [Cue, IAutoMovieMotionHumanGymnastics.IBeat])[] = [
    ["kick", p.kick],
    ["handsDown", p.handsDown],
    ["inverted", p.inverted],
    ...(p.kind === "cartwheel"
      ? [["firstHandUp", p.firstHandUp], ["firstFootDown", p.firstFootDown]] as const
      : [["release", p.release]] as const),
    ["feetDown", p.feetDown],
    ["relax", p.relax],
  ];
  const durations: IAutoMovieMotionHumanPhases.IPhase<Phase>[] = [];
  let previous: Phase = "approach";
  for (const [cue, beat] of beats) {
    const duration: IAutoMovieResult<number, IAutoMovieMotionError, null> =
      admitHumanNumericRange(`${cue}.seconds`, beat.seconds, {
        kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
      });
    if (!duration.success) return duration;
    durations.push({ name: previous, length: duration.value, fixed: true, event: false });
    previous = cue;
  }
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<Phase | "start" | "end">, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, { phases: durations, names: { end: "relax" } });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<Phase | "start" | "end"> = clock.value;
  const contacts: readonly IAutoMovieMotionHumanBase.ISupportContact<Cue>[] = [
    {
      ...AutoMovieMotionHumanFoot.entryContact<Cue>(context, lead),
      end: vault ? "kick" : "handsDown",
    },
    { ...AutoMovieMotionHumanFoot.entryContact<Cue>(context, trail), end: "kick" },
    {
      effector: { type: "hand", side: lead, surface: "palm" },
      target: p.hands[lead],
      start: "handsDown",
      end: p.kind === "cartwheel" ? "firstHandUp" : "release",
    },
    {
      effector: { type: "hand", side: trail, surface: "palm" },
      target: p.hands[trail],
      start: sideways ? "inverted" : "handsDown",
      end: p.kind === "cartwheel" ? "firstFootDown" : "release",
    },
    {
      effector: { type: "foot", side: trail, point: "sole" },
      target: p.feet[trail],
      start: p.kind === "cartwheel" ? "firstFootDown" : "feetDown",
    },
    {
      effector: { type: "foot", side: lead, point: "sole" },
      target: p.feet[lead],
      start: "feetDown",
    },
  ];
  const flights: readonly IAutoMovieMotionHumanBase.ISupportFlight<Cue>[] = [
    ...(vault ? [{ start: "kick", end: "handsDown" }] as const : []),
    ...(p.kind === "cartwheel" ? [] : [{ start: "release", end: "feetDown" }] as const),
  ];
  const prepared: ReturnType<typeof prepareHumanSupportedAction> = prepareHumanSupportedAction(
    context,
    phases,
    AutoMovieMotionHumanBase.support(context, {
      phases,
      contacts,
      flights,
      keys: beats.map(([time, { posture }]: typeof beats[number]): IAutoMovieMotionHumanBase.ISupportKey<Cue> => ({ time, posture })),
      balance: "free",
      ends: "standing",
    }),
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof prepareHumanSupportedAction> => {
      return AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases: { ...phases, events: (): never[] => [] },
        base,
        parts: [],
        family: p.kind,
        decisive: p.kind === "cartwheel" ? "inverted" : "feetDown",
        interrupts: defineHumanCuts({
          rows: [
            { target: "stand", window: "fromRelax", blend: "smooth" },
            { target: "walk", window: "fromRelax", blend: "smooth" },
          ],
        }),
      });
    },
  );
  return clock.warnings === undefined ? prepared : {
    ...prepared,
    warnings: [...clock.warnings, ...(prepared.warnings ?? [])],
  };
}
