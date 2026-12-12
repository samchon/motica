import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IAutoMovieResult, IAutoMovieMotionError } from "@automovie/interface";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanLieDown,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { LIE_DOWN_STAGE } from "./LIE_DOWN_STAGE";
import { lieDownRoutes } from "./lieDownRoutes";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Lower to the floor and hold the chosen posture.
 */
export function floorLieDown(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLieDown.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const position: IAutoMovieMotionHumanLieDown.Position =
    context.params.kind ?? "supine";
  const held: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "hold",
    context.params.hold ?? 2,
    { kind: "range", minimum: 0, maximum: null, unit: "s" },
  );
  if (!held.success) return held;
  const hold: number = held.value;
  const low: boolean = context.entry.base.kind !== "standing";
  const route: readonly (readonly [IAutoMovieMotionHumanBase.FloorPosture, string])[] =
    lieDownRoutes[position].filter(
      ([posture]) => !(low && posture === "kneel"),
    );
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<string>, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      ...(context.params.manner === undefined
        ? {}
        : { manner: context.params.manner }),
      phases: [
        { name: "getDown", length: { type: "range", range: LIE_DOWN_STAGE } },
        ...route.slice(0, -1).map(
          ([, name]): IAutoMovieMotionHumanPhases.IPhase<string> => ({
            name,
            length: { type: "range", range: LIE_DOWN_STAGE },
          }),
        ),
        { name: route.at(-1)![1], length: 0 },
        { name: "settled", length: hold, still: true },
      ],
    });
  if (!timing.success) return withContactWarnings(timing, held);
  const phases: IAutoMovieMotionHumanPhases<string> = timing.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: defineHumanCuts({
      rows: [
        {
          target: "crawl",
          window: { start: "settled", end: 1 },
          blend: 0.4,
        },
        ...(position === "prone"
          ? [
              {
                target: "getUp",
                window: { start: "settled", end: 1 },
                blend: "deliberate",
              } as const,
            ]
          : []),
      ],
    }),
    phases,
    base: AutoMovieMotionHumanBase.lieDown(context, {
      phases,
      start: "getDown",
      route: route.map(
        ([posture, time]): IAutoMovieMotionHumanBase.IFloorStage<string> => ({
          posture,
          time,
        }),
      ),
    }),
    decisive: "settled",
    parts: [],
  }), held, timing);
}
