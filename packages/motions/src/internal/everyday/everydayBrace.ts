import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBrace,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCut } from "../../authoring/AutoMovieMotionHumanCut";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { BRACE_HELD } from "./BRACE_HELD";
import { BRACE_SECONDS } from "./BRACE_SECONDS";
import { BRACE_SET } from "./BRACE_SET";

/**
 * Set a lowered, staggered stance with the palms raised toward an expected force.
 */
export function everydayBrace(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBrace.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { hold = BRACE_SECONDS, kind }: IAutoMovieMotionHumanBrace.IParams =
    context.params;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"prepare" | "set">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "prepare", length: BRACE_SET, fixed: true, event: false },
      {
        name: "set",
        length: AutoMovieMotionHumanPhases.fit(hold, BRACE_SET, BRACE_HELD)
          .remaining,
        fixed: true,
      },
    ],
  });
  if (!timed.success) return timed;
  const phases: IAutoMovieMotionHumanPhases<"start" | "prepare" | "set" | "end"> = timed.value;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.brace(
      context,
      { phases, time: "set", ...(kind === undefined ? {} : { kind }) },
      context.params,
    ),
    parts: [],
    interrupts: {
      any: [{ window: { start: 0, end: 1 }, kind: "inertialize", entry: 0 }],
      stand: [
        {
          window: { start: 0, end: 1 },
          kind: "inertialize",
          entry: 0,
          blend: AutoMovieMotionHumanCut.blend("deliberate"),
        },
      ],
    },
  });
  const warnings: readonly IAutoMovieMotionError[] = [...(timed.warnings ?? []), ...(prepared.warnings ?? [])];
  return warnings.length === 0 ? prepared : { ...prepared, warnings };
}
