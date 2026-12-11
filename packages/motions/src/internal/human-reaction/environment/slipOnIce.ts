import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanFoot } from "../../../authoring/AutoMovieMotionHumanFoot";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanTrunk } from "../../../authoring/AutoMovieMotionHumanTrunk";
import type { AutoMovieMotionHumanReaction } from "../../../reaction/AutoMovieMotionHumanReaction";
import { admitHumanEntryBase } from "../../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../../action-entry/requireHumanEntryPlanted";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

/** Compose a bearing heel slide and a trunk recovery on an entered stance. */
export function slipOnIce(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanReaction.IIceSlip>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const standing: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!standing.success) return standing;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  if (context.carrier !== undefined || context.entry.supports.some(({ support }: (typeof context.entry.supports)[number]): boolean =>
    support.kind !== "ground" || support.frame !== undefined))
    return humanValidationFailure(context, [{
      kind: "base",
      axis: "support",
      value: "level ground",
      reason: "the slipping heel and opposite plant must enter on a stationary level floor",
      fix: "enter on level ground or use the command for the declared support frame",
    }]);

  const { side, travel, slip, recover, lean }: typeof context.params = context.params;
  for (const [axis, value, unit] of [["travel", travel, "m"], ["slip", slip, "s"], ["recover", recover, "s"]] as const) {
    const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, {
      kind: "range", minimum: 0, maximum: null, unit, open: "minimum",
    });
    if (!admitted.success) return humanValidationFailure(context, admitted.errors);
  }
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"slipped" | "caught", "recovered">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "slipped", length: slip, fixed: true },
      { name: "caught", length: recover, fixed: true },
    ],
    names: { end: "recovered" },
  });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  const base: ReturnType<typeof AutoMovieMotionHumanBase.entered> = AutoMovieMotionHumanBase.entered(context, { phases });
  const backward: ReturnType<typeof AutoMovieMotionHumanTrunk.lean<string>> = AutoMovieMotionHumanTrunk.lean(context, {
    phases,
    start: "slipped",
    end: "recovered",
    rise: slip,
    fall: recover,
    toward: { type: "heading", azimuth: 180 },
    angle: lean,
    share: "spine",
  });
  if (!backward.success) return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [backward] }), clock);
  const heel: ReturnType<typeof AutoMovieMotionHumanFoot.slide<string>> = AutoMovieMotionHumanFoot.slide(
    AutoMovieMotionHumanAuthoring.over(context, [base, backward.value]),
    {
      phases,
      side,
      start: "slipped",
      end: "caught",
      along: { x: 0, y: 0, z: travel },
      part: "heel",
    },
  );
  // The heel track owns the moving foot for the whole slide and recovery.
  // A declined slide leaves the entry plant undisturbed.
  const stance: IAutoMovieMotionHumanPreparedPart = heel.success
    ? {
        ...base,
        contacts: base.contacts.filter(
          (contact: IAutoMovieMotionHumanPreparedContact): boolean =>
            contact.part !== `${side}Foot` || contact.kind !== "plant",
        ),
      }
    : base;
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: { success: true, value: stance, ...(clock.warnings === undefined ? {} : { warnings: clock.warnings }) },
    parts: [backward, heel],
    decisive: "slipped",
  });
}
