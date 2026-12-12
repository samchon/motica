import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanUtensilTasks } from "../../tasks/AutoMovieMotionHumanUtensilTasks";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

type WheelPhase = "bracing" | "supported" | "removed" | "returning" | "mounted" | "handsClear";

/** Keep both wheel grips on the same axial withdrawal and installation. */
export function prepareHumanWheelReseat(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.IWheelReseat>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { hub, wheel, lead, support } = context.params;
  if (hub.entity === wheel.entity)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "hub.entity",
      value: hub.entity,
      reason: "the wheel and its receiving hub are separate props",
      fix: "name the separate hub supporting that wheel",
    }, context.offset);
  const distance: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("clearance", context.params.clearance, {
    kind: "range", minimum: 0, maximum: null, unit: "m", open: "minimum",
  });
  if (!distance.success) return humanValidationFailure(context, distance.errors);
  const clearance: number = distance.value;
  const clock: IAutoMovieMotionHumanPhases.IPhase<WheelPhase>[] = [];
  for (const [name, axis] of [
    ["bracing", "braceSeconds"],
    ["supported", "extractSeconds"],
    ["removed", "holdSeconds"],
    ["returning", "installSeconds"],
    ["mounted", "releaseSeconds"],
  ] as const) {
    const length: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, context.params[axis], {
      kind: "range",
      minimum: 0,
      maximum: null,
      unit: "s",
      ...(axis === "holdSeconds" ? {} : { open: "minimum" }),
    });
    if (!length.success) return humanValidationFailure(context, length.errors);
    clock.push({ name, length: length.value, fixed: true, ...(name === "bracing" ? { event: false } : {}) });
  }
  clock.push({ name: "handsClear", length: 0, fixed: true });
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<WheelPhase>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, { phases: clock });
  if (!timed.success) return timed;
  const phases: IAutoMovieMotionHumanPhases<WheelPhase | "start" | "end"> = timed.value;
  const seated: IAutoMovieMotionHumanEffectorGoal = {
    effector: { type: "held", prop: wheel.entity, site: wheel.site },
    target: hub,
    align: "frame",
    freedom: { type: "fixed" },
  };
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [AutoMovieMotionHumanCustody.place(context, {
      phases,
      prop: wheel.entity,
      side: lead,
      target: { type: "mount", entity: hub.entity, site: hub.site },
      via: wheel.site,
      freedom: { type: "fixed" },
      setback: clearance,
      stages: [
        { type: "goal", goal: seated, start: "supported" },
        {
          type: "goal",
          goal: {
            ...seated,
            target: {
              type: "offset",
              of: hub,
              transform: {
                position: { x: 0, y: clearance, z: 0 },
                rotation: ORIGIN.rotation,
              },
            },
          },
          start: "removed",
          end: "returning",
        },
      ],
      start: "start",
      time: "mounted",
      end: "handsClear",
      support: {
        side: lead === "left" ? "right" : "left",
        site: support,
        freedom: { type: "fixed" },
        start: "supported",
        end: "mounted",
      },
    })],
    decisive: "mounted",
    family: "reseatWheel",
  });
  const warnings: readonly IAutoMovieMotionError[] = [...(timed.warnings ?? []), ...(prepared.warnings ?? [])];
  return warnings.length === 0 ? prepared : { ...prepared, warnings };
}
