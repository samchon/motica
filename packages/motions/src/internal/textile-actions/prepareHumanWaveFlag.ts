import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanPhases,
} from "../../authoring";
import type { AutoMovieMotionHumanTextile } from "../../everyday/AutoMovieMotionHumanTextile";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Wave a rigid staff and let the cloth solver follow the sewn hoist. */
export function prepareHumanWaveFlag(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanTextile.IWave>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { flag, staff, side, frame, outward, inward, settle } = context.params;
  const domain = context.prop(flag).prop.soft;
  if (domain === undefined || !("lattice" in domain) || domain.lattice.columns < 2 ||
      domain.anchors.filter(({ particle, binding }) => particle < domain.lattice.columns &&
        binding?.kind === "node" && binding.node === staff).length !== domain.lattice.columns)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "flag",
      value: flag,
      reason: "the flag's hoist does not follow the named rigid staff",
      fix: "place a soft flag with its complete hoist bound to this staff",
    }, context.offset);
  const out = admitHumanNumericRange("outward", outward.seconds, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!out.success) return out;
  const back = admitHumanNumericRange("inward", inward.seconds, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!back.success) return back;
  const settled = admitHumanNumericRange("settle", settle.seconds, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!settled.success) return settled;
  const timing: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"swing" | "extended" | "reversed", "settled">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "swing", length: out.value, fixed: true, event: false },
      { name: "extended", length: back.value, fixed: true },
      { name: "reversed", length: settled.value, fixed: true },
    ],
    names: { end: "settled" },
  });
  if (!timing.success) return withContactWarnings(timing, out, back, settled);
  const phases: typeof timing.value = timing.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [AutoMovieMotionHumanCustody.move(context, {
      phases,
      lead: side,
      prop: staff,
      frame,
      path: [
        { time: "extended", pose: outward.pose },
        { time: "reversed", pose: inward.pose },
        { time: "settled", pose: settle.pose },
      ],
      recourse: [],
    })],
    decisive: "reversed",
  }), out, back, settled, timing);
}
