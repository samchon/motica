import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanConditioning,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanFoot,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../../authoring/AutoMovieMotionHumanBase";
import { admitHumanEntryBase } from "../../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../../action-entry/requireHumanEntryPlanted";
import { admitHumanEntryFreeHand } from "../../action-entry/requireHumanEntryFreeHand";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { SIDES } from "../../reference-frames/SIDES";
import { standingWorkoutUpright } from "../standing-workout/standingWorkoutUpright";
import { standingExerciseFeet } from "./standingExerciseFeet";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareHumanSupportedAction } from "../../base/prepareHumanSupportedAction";

/** Lay the alternating single-foot hop over the keyed support command. */
export function prepareASkip(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanConditioning.ISkip>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const standing: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!standing.success) return standing;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  for (const side of SIDES) {
    const free: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: "arms" });
    if (!free.success) return free;
  }
  const { count, lead, timing, dip, knee, arms }: typeof context.params = context.params;
  const cycles: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("count", count, {
    kind: "range", minimum: 1, maximum: null, whole: true, unit: "",
  });
  if (!cycles.success) return cycles;
  const reps: number[] = Array.from({ length: cycles.value }, (_: unknown, index: number): number => index + 1);
  const level: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("dip", dip, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "deg",
  });
  if (!level.success) return level;
  for (const [name, seconds] of Object.entries(timing)) {
    const span: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("timing." + name, seconds, {
      kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
    });
    if (!span.success) return span;
  }
  const ground: ReturnType<typeof standingWorkoutUpright> = standingWorkoutUpright(context.entry.posture.joints);
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> = AutoMovieMotionHumanPhases.sequenceResult<string>(context, {
    phases: [
      { name: "prepare", length: timing.drive, fixed: true },
      ...reps.flatMap((n: number): IAutoMovieMotionHumanPhases.IPhase[] => [
      { name: `drive${n}`, length: timing.drive, fixed: true },
      { name: `loaded${n}`, length: timing.push, fixed: true },
      { name: `takeoff${n}`, length: timing.flight, fixed: true },
      { name: `landed${n}`, length: timing.absorb, fixed: true },
      { name: `absorbed${n}`, length: timing.return, fixed: true },
      ]),
      { name: "settled", length: timing.return, fixed: true },
    ],
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  const driven = (n: number): AutoMovieHumanSide => n % 2 === 1 ? lead : lead === "left" ? "right" : "left";
  const reset = (n: number): string => n === count ? "settled" : `drive${n + 1}`;
  const keys: readonly IAutoMovieMotionHumanBase.ISupportKey<string>[] = reps.flatMap(
    (n: number): IAutoMovieMotionHumanBase.ISupportKey<string>[] => {
      const raised: AutoMovieHumanSide = driven(n);
      const support: AutoMovieHumanSide = raised === "left" ? "right" : "left";
      function shape(bend: number): IAutoMovieMotionHumanExerciseKey.IKey {
        return standingWorkoutUpright({
          [`${raised}UpperLeg`]: [knee[0], 0, 0],
          [`${raised}LowerLeg`]: [knee[1], 0, 0],
          [`${support}UpperLeg`]: [bend / 2, 0, 0],
          [`${support}LowerLeg`]: [bend, 0, 0],
          [`${support}Foot`]: [bend / 2, 0, 0],
          [`${raised}UpperArm`]: [arms[1], 0, 0],
          [`${support}UpperArm`]: [arms[0], 0, 0],
          [`${raised}LowerArm`]: [arms[2], 0, 0],
          [`${support}LowerArm`]: [arms[2], 0, 0],
        });
      }
      const loaded: ReturnType<typeof shape> = shape(dip);
      const tall: ReturnType<typeof shape> = shape(0);
      return [
        { time: `loaded${n}`, posture: loaded },
        { time: `takeoff${n}`, posture: tall },
        { time: `landed${n}`, posture: tall },
        { time: `absorbed${n}`, posture: loaded },
        { time: reset(n), posture: ground },
      ];
    },
  );
  const contacts: readonly IAutoMovieMotionHumanBase.ISupportContact<string>[] = SIDES.flatMap(
    (side: AutoMovieHumanSide): IAutoMovieMotionHumanBase.ISupportContact<string>[] =>
      standingExerciseFeet(context, side, reps.map((n: number): IAutoMovieMotionHumanFoot.IPatternWindow<string> => side === driven(n)
        ? { leave: `drive${n}`, time: reset(n) }
        : { leave: `takeoff${n}`, time: `landed${n}` }), "ball").filter(
          ({ start, end }: IAutoMovieMotionHumanBase.ISupportContact<string>): boolean => (start === undefined ? 0 : phases.time(start)) <
            (end === undefined ? phases.end : phases.time(end)),
        ),
  );
  return withContactWarnings(prepareHumanSupportedAction(
    context,
    phases,
    AutoMovieMotionHumanBase.support(context, {
      phases, contacts, keys, balance: "static", ends: "standing",
      flights: reps.map((n: number): IAutoMovieMotionHumanBase.ISupportFlight<string> => ({ start: `takeoff${n}`, end: `landed${n}` })),
    }),
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
      decisive: `landed${count}`,
    }),
  ), clock);
}
