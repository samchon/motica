import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanStep } from "../../../authoring/AutoMovieMotionHumanStep";
import type {
  AutoMovieMotionHumanReaction,
} from "../../../reaction/AutoMovieMotionHumanReaction";
import { admitHumanEntryBase } from "../../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../../action-entry/requireHumanEntryPlanted";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";

/**
 * Regain balance on the feet after a bump or sudden movement underfoot.
 *
 * @see AutoMovieMotionHumanStep.capture
 * @mechanics delegated
 */
export function balanceRecovery(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanReaction.IBalanceRecovery>,
): IAutoMovieResult<
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPrepared | null
> {
  const entered: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!entered.success) return entered;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const { impulse, wait, recover }: AutoMovieMotionHumanReaction.IBalanceRecovery = context.params;
  const duration: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("recover", recover, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
  });
  if (!duration.success) return duration;
  const schedule: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"wait" | "disturbed">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "wait", length: wait, fixed: true, event: false },
      { name: "disturbed", length: duration.value, fixed: true },
    ],
  });
  if (!schedule.success) return schedule;
  const phases: typeof schedule.value = schedule.value;
  const capture: ReturnType<typeof AutoMovieMotionHumanStep.capture<"start" | "wait" | "disturbed" | "end">> = AutoMovieMotionHumanStep.capture(context, {
    phases, impulse, time: "disturbed",
  });
  if (capture.success) {
    const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [capture.value],
      decisive: "disturbed",
    });
    return withContactWarnings(prepared, schedule, capture);
  }
  const captured: typeof capture.value = capture.value;
  const end: number = captured?.events.at(-1)?.time ?? phases.time("disturbed");
  if (end <= 0) return withContactWarnings({ ...capture, value: null }, schedule);
  const prefix: typeof phases = {
    ...phases,
    end,
    events: (): IAutoMovieMotionEvent[] => phases.events().filter((event: IAutoMovieMotionEvent): boolean => event.time < end),
  };
  const parts: IAutoMovieMotionHumanPreparedPart[] = captured === null ? [] : [{
    ...captured,
    contacts: captured.contacts.map((contact: IAutoMovieMotionHumanPreparedContact): IAutoMovieMotionHumanPreparedContact => ({
      ...contact,
      start: (contact.start * phases.end) / end,
      end: (contact.end * phases.end) / end,
    })),
  }];
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: prefix,
    base: AutoMovieMotionHumanBase.entered(context, { phases: prefix }),
    parts,
  });
  return withContactWarnings({
    ...capture,
    value: prepared.value,
    warnings: [...(capture.warnings ?? []), ...(prepared.warnings ?? [])],
    errors: prepared.success ? capture.errors : [...capture.errors, ...prepared.errors],
  }, schedule);
}
