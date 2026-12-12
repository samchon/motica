import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLieOnSurface,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/**
 * Lie down on a raised surface from sitting on its edge, or sit back up.
 */
export function floorLieOnSurface(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLieOnSurface>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanLieOnSurface = context.params;
  const held: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "hold",
    p.hold ?? 0,
    { kind: "range", minimum: 0, maximum: null, unit: "s" },
  );
  if (!held.success) return held;
  const hold: number = held.value;
  const from: "lowering" | "sitUp" = p.rise === true ? "sitUp" : "lowering";
  const end: "lateral" | "supine" | "seated" =
    p.rise === true ? "seated" : (p.position ?? "supine");
  const viaSide: boolean = (p.position ?? "supine") === "supine";
  const stage: IAutoMovieMotionHumanPhases.Length = {
    type: "range",
    range: {
      key: "lieOnSurface.stage",
      novice: 1.2,
      elite: 1.2,
      unit: "s",
      source: {
        type: "provisional",
        missing: "timing and trial variation as adults move between an edge seat and lying",
      },
      axis: "timing",
      scatter: [0.12, 0.05],
    },
  };
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> = AutoMovieMotionHumanPhases.sequenceResult(
    context,
    {
      ...(p.manner === undefined ? {} : { manner: p.manner }),
      phases: [
        { name: from, length: stage },
        ...(viaSide ? [{ name: "lateral", length: stage }] : []),
        { name: end, length: 0 },
        { name: "settled", length: hold, still: true },
      ],
    },
  );
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  const fitted: ReturnType<typeof AutoMovieMotionHumanBase.lieOn<string>> = AutoMovieMotionHumanBase.lieOn(context, {
    phases,
    start: from,
    times: viaSide ? ["lateral", end] : [end],
    prop: p.prop,
    edge: p.edge,
    ...(p.surface === undefined ? {} : { surface: p.surface }),
    ...(p.position === undefined ? {} : { position: p.position }),
    ...(p.rise === undefined ? {} : { rise: p.rise }),
  });
  const base: typeof fitted = clock.warnings === undefined
    ? fitted
    : { ...fitted, warnings: [...clock.warnings, ...(fitted.warnings ?? [])] };
  if (!base.success) {
    if (base.value === null) return noHumanMotionValue(base);
    const end: number = base.value.end;
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: { end, events: () => phases.events().filter(({ time }): boolean => time <= end) },
      base,
      parts: [],
    });
  }
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: {
      any: [
        {
          window: { start: "settled", end: 1 },
          kind: "inertialize",
          entry: 0,
        },
      ],
    },
    phases,
    base,
    parts: [],
    decisive: "settled",
  });
}
