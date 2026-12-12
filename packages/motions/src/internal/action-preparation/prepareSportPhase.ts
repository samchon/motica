import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanInterruptRow,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanCut } from "../../authoring/AutoMovieMotionHumanCut";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";

/** Keep a refused plan's playable base without a completion cue or cuts. */
export function prepareSportPhase(
  context: IAutoMovieMotionHumanActionContext,
  base: IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError>,
  end: number,
  family: string,
  decisive?: string,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const name: "crossing" | "act" = family === "parkourVault" ? "crossing" : "act";
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<typeof name>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name, length: end, fixed: true, event: false }],
    });
  if (!clock.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      family,
      phases: { end, events: (): IAutoMovieMotionEvent[] => [] },
      base,
      parts: [clock],
    });
  const cuts: readonly string[] = base.success && name === "act" ? ["stand", "walk", family] : [];
  const warnings: IAutoMovieMotionError[] = [...(base.warnings ?? []), ...(clock.warnings ?? [])];
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    family,
    phases: { ...clock.value, events: (): IAutoMovieMotionEvent[] => [] },
    base: warnings.length === 0 ? base : { ...base, warnings },
    parts: [],
    ...(base.success && decisive !== undefined ? { decisive } : {}),
    ...(cuts.length === 0 ? {} : {
      interrupts: Object.fromEntries(
        cuts.map(
          (cut: string): [string, IAutoMovieMotionHumanInterruptRow[]] => [
            cut,
            [{
              window: { start: "relax", end: 1 },
              kind: "inertialize",
              entry: 0,
              blend: AutoMovieMotionHumanCut.blend("deliberate"),
            }],
          ],
        ),
      ),
    }),
  });
}
