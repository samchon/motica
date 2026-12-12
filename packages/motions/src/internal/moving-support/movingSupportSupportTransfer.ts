import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanStep,
} from "../../authoring/index";
import type { AutoMovieMotionHumanMovingSupport } from "../../carrier/AutoMovieMotionHumanMovingSupport";
import { TRANSFER_CUTS } from "./TRANSFER_CUTS";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Step onto or off a moving deck while remaining upright.
 */
export function movingSupportSupportTransfer(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanMovingSupport.ITransfer>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { approach, transfer, settle, ...destinations }: AutoMovieMotionHumanMovingSupport.ITransfer =
    context.params;
  const settled: IAutoMovieResult<number, IAutoMovieMotionError, null> = admitHumanNumericRange("settle", settle, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
  });
  if (!settled.success) return settled;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"lift" | "lead" | "boarded">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "lift", length: approach, fixed: true, event: false },
      { name: "lead", length: transfer, fixed: true, event: false },
      {
        name: "boarded",
        length: settled.value,
        fixed: true,
        event: false,
      },
    ],
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<"start" | "lift" | "lead" | "boarded" | "end"> = clock.value;
  const boarded: ReturnType<typeof AutoMovieMotionHumanStep.board> = AutoMovieMotionHumanStep.board(context, {
    ...destinations,
    phases,
    start: "lift",
    time: "lead",
    end: "boarded",
  });
  return prepareHumanSupportedAction(
    context,
    phases,
    clock.warnings === undefined
      ? boarded
      : { ...boarded, warnings: [...clock.warnings, ...(boarded.warnings ?? [])] },
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => {
      const landed: readonly IAutoMovieMotionHumanPreparedContact[] =
        base.contacts.filter(({ kind, end }) => kind === "plant" && end === 1);
      const left: IAutoMovieMotionHumanPreparedContact["support"] | undefined =
        landed.find(({ part }) => part === "leftFoot")?.support;
      const right: IAutoMovieMotionHumanPreparedContact["support"] | undefined =
        landed.find(({ part }) => part === "rightFoot")?.support;
      const riding: boolean =
        left?.kind === "prop" &&
        right?.kind === "prop" &&
        left.subject === right.subject &&
        context.entry.holds.left === undefined &&
        context.entry.holds.right === undefined;
      return AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: [],
        decisive: "boarded",
        family: "supportTransfer",
        interrupts: riding ? TRANSFER_CUTS : {},
      });
    },
  );
}
