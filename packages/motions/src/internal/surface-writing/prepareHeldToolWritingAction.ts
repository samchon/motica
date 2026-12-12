import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanTrace,
} from "../../authoring";
import type { AutoMovieMotionHumanHeldTool } from "../../handling/AutoMovieMotionHumanHeldTool";
import { HumanMotionBound } from "../human-refusal-diagnostics/HumanMotionBound";

/** Stage the held pen's approach, stroke and lift in the named surface frame. */
export function prepareHeldToolWritingAction(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanHeldTool.IWrite>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const {
    tool,
    tip,
    side,
    surface,
    ready,
    first,
    segments,
    lifted,
    approach,
    lift,
  } = context.params;
  const admitted: readonly IAutoMovieResult<number, IAutoMovieMotionError, null>[] = [
    readHumanValidation(context, (): number => HumanMotionBound.above("ready.y", ready.y, 0, "m")),
    readHumanValidation(context, (): number => HumanMotionBound.above("lifted.y", lifted.y, 0, "m")),
    readHumanValidation(context, (): number => HumanMotionBound.above("approach", approach, 0, "s")),
    readHumanValidation(context, (): number => HumanMotionBound.above("lift", lift, 0, "s")),
  ];
  const errors: IAutoMovieMotionError[] = admitted.flatMap(
    (finding: IAutoMovieResult<number, IAutoMovieMotionError, null>): readonly IAutoMovieMotionError[] =>
      finding.success ? [] : finding.errors,
  );
  if (errors.length !== 0) return { success: false, value: null, errors };
  const stroke: readonly IAutoMovieMotionHumanPhases.IPhase[] = segments.map(
    (
      { seconds }: AutoMovieMotionHumanHeldTool.IWriteSegment,
      i: number,
    ): IAutoMovieMotionHumanPhases.IPhase => ({
      name: i === 0 ? "strokeStart" : `strokeVertex${i}`,
      length: seconds,
      fixed: true,
      event: i === 0,
    }),
  );
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<string>, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "approach",
          length: approach,
          fixed: true,
          event: false,
        },
        ...stroke,
        {
          name: "strokeEnd",
          length: lift,
          fixed: true,
        },
      ],
    });
  if (!timing.success) return timing;
  const phases: IAutoMovieMotionHumanPhases<string> = timing.value;
  const ratio: (seconds: number) => number = phases.linear("start", "end");
  const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(context, { phases });
  const held: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry> = AutoMovieMotionHumanCustody.prepareCarry(context, {
    phases,
    prop: tool,
    sides: [side],
    start: "start",
    end: "end",
  });
  if (!held.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [held],
    });
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [
      held,
      AutoMovieMotionHumanTrace.along(context, {
        phases,
        start: "start",
        end: "end",
        frame: surface,
        effector: { type: "held", prop: tool, site: tip },
        path: {
          type: "polyline",
          points: [
            ready,
            { ...first, y: 0 },
            ...segments.map(({ point }: AutoMovieMotionHumanHeldTool.IWriteSegment): IAutoMovieVector3 => ({
              ...point,
              y: 0,
            })),
            lifted,
          ],
        },
        ratios: [
          0,
          ...stroke.map(
            ({ name }: IAutoMovieMotionHumanPhases.IPhase): number =>
              ratio(phases.time(name)),
          ),
          ratio(phases.time("strokeEnd")),
          1,
        ],
      }),
    ],
    family: "write",
    decisive: "strokeStart",
    interrupts: defineHumanCuts({
      rows: [
        { target: "write", window: { start: 1, end: 1 }, keep: ["grip"] },
      ],
    }),
  }), timing);
}
