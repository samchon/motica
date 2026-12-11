import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import type {
  AutoMovieHumanSide,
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
import { OTHER_SIDE } from "./OTHER_SIDE";
import type { ShimmyInstant } from "./ShimmyInstant";
import { prepareLedgePhases } from "./prepareLedgePhases";

/**
 * Shimmy one grip pair along a ledge from an existing hang.
 */
export function ledgeShimmy(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLedge.IShimmy>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const {
    grips,
    next,
    lead,
    shift,
    leadReach,
    transfer,
    followReach,
    hold,
  }: AutoMovieMotionHumanLedge.IShimmy = context.params;
  const follow: AutoMovieHumanSide = OTHER_SIDE[lead];
  const clock: ReturnType<typeof prepareLedgePhases<ShimmyInstant>> = prepareLedgePhases<ShimmyInstant>(context, {
    phases: [
      { name: "shift", length: shift, event: false, fixed: true },
      { name: "leadRelease", length: leadReach, fixed: true },
      { name: "leadGrip", length: transfer, fixed: true },
      { name: "followRelease", length: followReach, fixed: true },
      { name: "arrived", length: hold, fixed: true },
    ],
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<ShimmyInstant> = clock.value;
  const prepared: ReturnType<typeof prepareHumanSupportedAction> = prepareHumanSupportedAction(
    context,
    phases,
    AutoMovieMotionHumanBase.support(context, {
      phases,
      contacts: [
        {
          effector: GRIP[lead],
          target: grips[lead],
          kind: "grip",
          end: "leadRelease",
        },
        {
          effector: GRIP[follow],
          target: grips[follow],
          kind: "grip",
          end: "followRelease",
        },
        {
          effector: GRIP[lead],
          target: next[lead],
          kind: "grip",
          start: "leadGrip",
        },
        {
          effector: GRIP[follow],
          target: next[follow],
          kind: "grip",
          start: "arrived",
        },
      ],
      balance: "free",
      ends: "hanging",
    }),
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
      family: "ledgeShimmy",
      decisive: "arrived",
      interrupts: defineHumanCuts({
        rows: [
          { target: "ledgeHang", window: { start: "arrived", end: 1 } },
          { target: "ledgeShimmy", window: { start: "arrived", end: 1 } },
          { target: "mantle", window: { start: "arrived", end: 1 } },
          { target: "climbUp", window: { start: "arrived", end: 1 } },
          { target: "dropDown", window: { start: "arrived", end: 1 } },
        ],
      }),
    }),
  );
  return clock.warnings === undefined
    ? prepared
    : { ...prepared, warnings: [...clock.warnings, ...(prepared.warnings ?? [])] };
}
