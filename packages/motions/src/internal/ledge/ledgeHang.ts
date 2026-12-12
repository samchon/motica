import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
} from "../../authoring/index";
import type { AutoMovieMotionHumanLedge } from "../../climbing/AutoMovieMotionHumanLedge";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { GRIP } from "./GRIP";
import { prepareLedgePhases } from "./prepareLedgePhases";

/**
 * Hold an existing two-handed ledge hang.
 */
export function ledgeHang(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLedge.IHang>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const { grips, hold }: AutoMovieMotionHumanLedge.IHang = context.params;
  const clock: ReturnType<typeof prepareLedgePhases<"hanging">> = prepareLedgePhases(context, {
    phases: [{ name: "hanging", length: hold, fixed: true }],
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<"start" | "hanging" | "end"> = clock.value;
  const prepared: ReturnType<typeof prepareHumanSupportedAction> = prepareHumanSupportedAction(
    context,
    phases,
    AutoMovieMotionHumanBase.support(context, {
      phases,
      contacts: [
        { effector: GRIP.left, target: grips.left, kind: "grip" },
        { effector: GRIP.right, target: grips.right, kind: "grip" },
      ],
      balance: "free",
      ends: "hanging",
    }),
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
      family: "ledgeHang",
      decisive: "hanging",
      interrupts: defineHumanCuts({
        rows: [
          { target: "ledgeShimmy", window: { start: "hanging", end: 1 } },
          { target: "mantle", window: { start: "hanging", end: 1 } },
          { target: "climbUp", window: { start: "hanging", end: 1 } },
          { target: "dropDown", window: { start: "hanging", end: 1 } },
        ],
      }),
    }),
  );
  return clock.warnings === undefined
    ? prepared
    : { ...prepared, warnings: [...clock.warnings, ...(prepared.warnings ?? [])] };
}
