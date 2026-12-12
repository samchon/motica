import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanInterruptRow,
} from "@automovie/interface";

import { prepareReadHumanTime } from "../../frame-composition/prepareReadHumanTime";
import type { IBefore as IHumanSegmentCutBefore } from "./IBefore";
import type { ICut } from "./ICut";
import type { IEntered as IHumanSegmentCutEntered } from "./IEntered";
import type { IPrevious as IHumanSegmentCutPrevious } from "./IPrevious";
import { matches } from "./matches";

/**
 * The cut entering an action at a second makes of the previous action, or
 * null when it makes none (a gap or a natural end). Both ends of a
 * declared window must refer to instants on the preceding motion.
 */
export function find(
  previous: IHumanSegmentCutPrevious,
  before: IHumanSegmentCutBefore,
  props: IHumanSegmentCutEntered,
): IAutoMovieResult<ICut | null, IAutoMovieMotionError, null> {
  const { name, start, accepts, family }: IHumanSegmentCutEntered = props;
  // An action aligned to an instant may start while the previous one still
  // runs; that ends the previous one there, which is a cut like any other.
  const into: boolean = start < previous.end - 1e-9;
  if (
    !into &&
    (before.cut === undefined || Math.abs(before.end - start) > 1e-9)
  )
    return { success: true, value: null };
  const time: number = (into ? start : previous.end) - previous.offset;
  const share: number = time / previous.motion.end;
  // The source's row for this action, then what the entered action accepts
  // from this source, then either side's rule for every action. A row of
  // an action is read under its own name first and its family's after.
  const rows: readonly IAutoMovieMotionHumanInterruptRow[] =
    previous.motion.interrupts[name] ??
    previous.motion.interrupts[family] ??
    accepts[previous.name] ??
    accepts[previous.motion.family ?? previous.name] ??
    previous.motion.interrupts.any ??
    accepts.any ??
    [];
  const events: readonly IAutoMovieMotionEvent[] =
    previous.attempted === true ? [] : previous.motion.events;
  const second: ReturnType<typeof prepareReadHumanTime> =
    prepareReadHumanTime({ ...previous.motion, events }, start);
  const tolerance: number = 1e-9 * previous.motion.end;
  const warnings: IAutoMovieMotionError[] = [];
  let row: IAutoMovieMotionHumanInterruptRow | undefined;
  for (const candidate of rows) {
    const a: ReturnType<typeof second> = second(candidate.window.start);
    const b: ReturnType<typeof second> = candidate.window.end === candidate.window.start
      ? a
      : second(candidate.window.end);
    warnings.push(...(a.warnings ?? []));
    if (b !== a) warnings.push(...(b.warnings ?? []));
    if (!a.success || !b.success) return {
      success: false,
      value: null,
      errors: [...(a.success ? [] : a.errors), ...(b.success || b === a ? [] : b.errors)],
      ...(warnings.length === 0 ? {} : { warnings }),
    };
    if (time < a.value - tolerance || time > b.value + tolerance) continue;
    const marker: string | undefined =
      candidate.kind === "phase" ? candidate.marker : undefined;
    if (marker !== undefined && !events.some(
      (event: IAutoMovieMotionEvent): boolean =>
        Math.abs(event.time - time) <= tolerance && matches(event.name, marker),
    )) continue;
    row = candidate;
    break;
  }
  return {
    success: true, value: { share, rows, row },
    ...(warnings.length === 0 ? {} : { warnings }),
  };
}
