import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanFoot,
  AutoMovieMotionHumanGrip,
  AutoMovieMotionHumanLook,
  AutoMovieMotionHumanPhases,
} from "../../authoring/index";
import type { AutoMovieMotionHumanVehicleCabin } from "../../carrier/AutoMovieMotionHumanVehicleCabin";
import type { ICues } from "./ICues";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Put the same seated contacts and two-hand division on either cabin clock. */
export function prepare(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanVehicleCabin.ICabin>,
  control: IAutoMovieMotionFrameTargetSite,
  glance: IAutoMovieMotionFrameTarget,
  lever: AutoMovieMotionHumanVehicleCabin.ILever,
  cues: ICues,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { seat, feet, primaryHand, approach, scan, stroke, recover }: AutoMovieMotionHumanVehicleCabin.ICabin =
    context.params;
  const operatingHand: AutoMovieHumanSide =
    primaryHand === "left" ? "right" : "left";
  const entered = admitHumanEntryBase(context, ["seated"]);
  if (!entered.success) return entered;
  const primary = admitHumanEntryFreeHand(context, {
    side: primaryHand,
    axis: "primaryHand",
  });
  if (!primary.success) return primary;
  const operating = admitHumanEntryFreeHand(context, {
    side: operatingHand,
    axis: "lever",
  });
  if (!operating.success) return operating;
  const timings: IAutoMovieMotionHumanPhases.IPhase<string>[] = [];
  const errors: IAutoMovieMotionError[] = [];
  for (const [axis, name, duration] of [
    ["approach", "approach", approach],
    ["scan", cues.scan, scan],
    ["stroke", cues.stroke, stroke],
    ["recover", "recover", recover],
  ] as const) {
    const span = admitHumanNumericRange(axis, duration, {
      kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
    });
    if (span.success) timings.push({ name, length: span.value, fixed: true });
    else errors.push(...span.errors);
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  const timing: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> = AutoMovieMotionHumanPhases.sequenceResult(context, { phases: timings });
  if (!timing.success) return withContactWarnings(timing, entered, primary, operating);
  const phases: typeof timing.value = timing.value;
  const support: ReturnType<typeof AutoMovieMotionHumanBase.ride> = AutoMovieMotionHumanBase.ride(context, {
    ...seat,
    phases,
    posture: "seat",
  });
  return withContactWarnings(prepareHumanSupportedAction(context, phases, support, place), entered, primary, operating, timing);

  function place(base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
    const riding: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(context, [base]);
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [
        AutoMovieMotionHumanFoot.plant(riding, {
          phases,
          side: "left",
          target: feet.left,
          start: "start",
          end: "end",
          track: "live",
        }),
        AutoMovieMotionHumanFoot.plant(riding, {
          phases,
          side: "right",
          target: feet.right,
          start: "start",
          end: "end",
          track: "live",
        }),
        AutoMovieMotionHumanGrip.on(riding, {
          phases,
          side: primaryHand,
          target: control,
          time: cues.scan,
          take: false,
          beneath: base,
        }),
        AutoMovieMotionHumanLook.at(riding, {
          phases,
          target: glance,
          start: cues.scan,
          end: cues.stroke,
          recruit: "head",
        }),
        AutoMovieMotionHumanGrip.drive(riding, {
          phases,
          target: lever.target,
          effector: { type: "hand", side: operatingHand, surface: "grip" },
          mechanism: { type: "swing", angle: lever.angle },
          start: cues.scan,
          time: cues.stroke,
          holdEnd: "recover",
          end: "end",
        }),
      ],
      decisive: cues.stroke,
    });
  }
}
