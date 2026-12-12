import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import type { AutoMovieMotionHumanWardrobe } from "../../dressing/AutoMovieMotionHumanWardrobe";
import type { HumanThreadInput } from "../apparel/overhead/HumanThreadInput";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { WARDROBE_RECOVERY_CUTS } from "./WARDROBE_RECOVERY_CUTS";
import type { IThreadRow } from "./prepare-wardrobe-thread/IThreadRow";
import { THREAD_ROWS } from "./prepare-wardrobe-thread/THREAD_ROWS";

/** Retain the authored opening and recovery stops when the limb threads the garment. */
export function prepareWardrobeThread(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWardrobe.IThread>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { kind, prop, side }: AutoMovieMotionHumanWardrobe.IThread =
    context.params;
  const row: IThreadRow = THREAD_ROWS[kind];
  const sleeve: boolean = row.limb === "Arm";
  const passing: HumanThreadInput = {
    garment: prop,
    limb: `${side}${row.limb}`,
    opening: sleeve ? `${side}SleeveOpening` : "opening",
    direction: row.direction,
  };
  // A length left out is the measured passage's own.
  const natural =
    context.params.approach === undefined ||
    context.params.passage === undefined ||
    context.params.recover === undefined
      ? AutoMovieMotionHumanReach.measureThread(context, passing)
      : undefined;
  if (natural !== undefined && !natural.success) return natural;
  const measured = natural?.value;
  const approach: number = context.params.approach ?? measured!.opening;
  const passage: number = context.params.passage ?? measured!.clear - measured!.opening;
  const recover: number = context.params.recover ?? measured!.end - measured!.clear;
  const recovery = admitHumanNumericRange("recover", recover, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!recovery.success) return recovery;
  const timing: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"approach" | "crossing" | "recovery", string>> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "approach", length: approach, fixed: true, event: false },
      { name: "crossing", length: passage, fixed: true, event: false },
      {
        name: "recovery",
        length: recovery.value,
        fixed: true,
        event: false,
      },
    ],
    names: {
      crossing: row.openingEvent,
      recovery: row.clearEvent,
      end: "relax",
    },
  });
  if (!timing.success) return withContactWarnings(timing, natural, recovery);
  const phases: typeof timing.value = timing.value;
  const written = AutoMovieMotionHumanReach.thread(context, {
      ...passing,
      phases,
      times: { opening: "crossing", clear: "recovery" },
  });
  const warnings: readonly IAutoMovieMotionError[] = [...(natural?.warnings ?? []), ...(recovery.warnings ?? []), ...(timing.warnings ?? [])];
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    family: "wardrobe",
    phases,
    base: sleeve ? AutoMovieMotionHumanBase.entered(context, { phases }) : written,
    parts: sleeve ? [written] : [],
    decisive: row.clearEvent,
    interrupts: WARDROBE_RECOVERY_CUTS,
  });
  return warnings.length === 0
    ? prepared
    : { ...prepared, warnings: [...warnings, ...(prepared.warnings ?? [])] };
}
