import type { IAutoMovieMotionError, IAutoMovieMotionHumanInterruptRow, IAutoMovieResult } from "@automovie/interface";

import type { ICut } from "./ICut";
import type { IEntered as IHumanSegmentCutEntered } from "./IEntered";
import { find } from "./find";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/**
 * The interrupt row that legalises entering an action at a second, or
 * null when nothing is interrupted.
 * Parameter subject: The person, for messages.
 * Parameter previous: The person's previous action.
 * Parameter before: Its schedule entry.
 * Parameter name: The action entered.
 * Parameter start: The entry second.
 * Parameter accepts: The entered action's own table of what may be cut into it.
 * Returns: The row, or null for a first action, a gap or a natural end.
 * A cut outside every legal window reports all usable windows.
 */
export function row(
  props: IHumanSegmentCutEntered,
): IAutoMovieResult<IAutoMovieMotionHumanInterruptRow | null, IAutoMovieMotionError> {
  const { subject, previous, before, name }: IHumanSegmentCutEntered = props;
  if (previous === undefined || before === undefined) return { success: true, value: null };
  const selected: ReturnType<typeof find> = find(previous, before, props);
  if (!selected.success) return selected;
  const cut: ICut | null = selected.value;
  if (cut === null || cut.row !== undefined) return { ...selected, value: cut?.row ?? null };
  const { rows, share }: ICut = cut;
  const legal: string =
    rows.length === 0
      ? "none declared"
      : rows
          .map(
            (r: IAutoMovieMotionHumanInterruptRow): string => {
              const marker: string = r.kind === "phase" && r.marker !== undefined
                ? `: ${r.marker}`
                : "";
              return `[${r.window.start}, ${r.window.end}] (${r.kind}${marker})`;
            },
          )
          .join(", ");
  const next: string[] = Object.keys(previous.motion.interrupts);
  return { ...selected, success: false, value: null, errors: [toHumanMotionError({
    kind: "cut",
    performer: subject,
    axis: "cut",
    value: share,
    feasible: {
      kind: "alternatives",
      values: rows.map(
        (r: IAutoMovieMotionHumanInterruptRow): string =>
          `[${r.window.start}, ${r.window.end}]`,
      ),
    },
    reason: `${previous.name} cannot be cut into ${name} at share ${share.toFixed(3)} of itself; its legal windows into ${name}: ${legal}`,
    fix:
      rows.length === 0
        ? `let ${previous.name} end before ${name}, or cut it into an action it declares a window for (${next.join(", ") || "none"})`
        : `cut ${previous.name} inside one of those windows (a share or an event name of it), on its marker when the row names one, or let it end`,
  }, props.start)] };
}
