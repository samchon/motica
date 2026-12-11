import type {
  AutoMovieMotionHumanActionKey,
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanCut,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanInterruptRow,
} from "@automovie/interface";

import { humanCutWindowsOverlap } from "./humanCutWindowsOverlap";
import { prepareHumanCutRow } from "./prepareHumanCutRow";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Create the target table and refuse overlapping rows in authored order. */
export function prepareHumanCutTable(
  props: IAutoMovieMotionHumanCut.ITable,
): IAutoMovieResult<
  IAutoMovieMotionHumanActionLaw["interrupts"],
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionLaw["interrupts"] | null
> {
  const rows: Partial<
    Record<
      AutoMovieMotionHumanActionKey | "any",
      IAutoMovieMotionHumanInterruptRow[]
    >
  > = Object.create(null);
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  let admitted: number = 0;
  for (const [i, cut] of props.rows.entries()) {
    const row: ReturnType<typeof prepareHumanCutRow> = prepareHumanCutRow(cut);
    for (const warning of row.warnings ?? [])
      warnings.push({ ...warning, path: `rows[${i}].${warning.path}` });
    if (!row.success) {
      for (const error of row.errors)
        errors.push({ ...error, path: `rows[${i}].${error.path}` });
      continue;
    }
    const read: IAutoMovieMotionHumanInterruptRow = row.value;
    const earlier: IAutoMovieMotionHumanInterruptRow[] =
      rows[cut.target] ?? [];
    if (
      earlier.some((other: IAutoMovieMotionHumanInterruptRow): boolean =>
        humanCutWindowsOverlap(other.window, read.window),
      )
    ) {
      errors.push(toHumanMotionError({
        kind: "cut",
        axis: `rows[${i}]`,
        value: cut.target,
        reason: `two rows cut into ${cut.target} over overlapping windows`,
        fix: "give the target one row per window, or windows that do not overlap",
      }));
      continue;
    }
    ++admitted;
    earlier.push(read);
    rows[cut.target] = earlier;
  }
  return errors.length === 0
    ? { success: true, value: rows, ...(warnings.length === 0 ? {} : { warnings }) }
    : { success: false, value: admitted === 0 ? null : rows, errors, ...(warnings.length === 0 ? {} : { warnings }) };
}
