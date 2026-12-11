import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanConduct,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanInstrumentStroke,
  AutoMovieMotionHumanTrace,
} from "../../authoring";
import { prepareCustodyCarry } from "../custody/custodyCarry";
import { HUMAN_CONDUCTING_FIGURES } from "./HUMAN_CONDUCTING_FIGURES";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/** Stage a metered baton action around the prepared beat figure. */
export function prepareHumanConduct(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanConduct.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { baton, meter }: IAutoMovieMotionHumanConduct.IParams = context.params;
  const figure: ReturnType<typeof AutoMovieMotionHumanInstrumentStroke.beatFigure> = AutoMovieMotionHumanInstrumentStroke.beatFigure(context, {
    ...context.params,
    ictuses: HUMAN_CONDUCTING_FIGURES[meter],
  });
  if (figure.value === null) return noHumanMotionValue(figure);
  const { phases, side, path, ratios }: AutoMovieMotionHumanInstrumentStroke.IBeatFigurePlan = figure.value;
  const held: ReturnType<typeof prepareCustodyCarry> = prepareCustodyCarry(context, {
    phases,
    prop: baton,
    sides: [side],
    start: "start",
    end: "end",
  });
  const authored: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: figure.success ? phases : { end: phases.end, events: () => [] },
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: held.success
      ? [held, AutoMovieMotionHumanTrace.along(context, {
        phases,
        start: "start",
        end: "end",
        effector: { type: "held", prop: baton, site: "tip" },
        frame: { type: "root" },
        path,
        ratios,
      })]
      : [held],
    family: "conduct",
    ...(figure.success ? { decisive: "strokeStart",
    interrupts: defineHumanCuts({
      rows: [
        {
          target: "any",
          window: { start: "strokeEnd", end: 1 },
          blend: "deliberate",
          keep: ["grip"],
        },
      ],
    }) } : {}),
  });
  const warnings: readonly IAutoMovieMotionError[] = [
    ...(figure.warnings ?? []),
    ...(authored.warnings ?? []),
  ];
  const metadata: Pick<typeof authored, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!figure.success)
    return {
      success: false,
      value: authored.value,
      errors: [...figure.errors, ...(authored.success ? [] : authored.errors)],
      ...metadata,
    };
  return { ...authored, ...metadata };
}
