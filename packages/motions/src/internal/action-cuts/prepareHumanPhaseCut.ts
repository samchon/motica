import type { IAutoMovieMotionHumanCut, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { prepareHumanCutRow } from "./prepareHumanCutRow";

/** Declare and validate the matched marker of a cycle change. */
export function prepareHumanPhaseCut(
  props: IAutoMovieMotionHumanCut.IPhase,
): IAutoMovieResult<IAutoMovieMotionHumanCut.IRow, IAutoMovieMotionError, null> {
  const authored: IAutoMovieMotionHumanCut.IRow = {
    target: props.target,
    kind: "phase",
    window: props.window ?? "anytime",
    marker: props.marker,
    entry: props.marker,
    blend: props.blend ?? "smooth",
    keep: props.keep ?? ["stanceFoot"],
  };
  const row: ReturnType<typeof prepareHumanCutRow> = prepareHumanCutRow(authored);
  return row.success ? { ...row, value: authored } : row;
}
