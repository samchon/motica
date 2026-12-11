import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEntry,
  AutoMovieMotionHumanPhases,
} from "../../authoring";
import type { AutoMovieMotionHumanTasks } from "../../tasks/AutoMovieMotionHumanTasks";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { prepareCustodyShareResult } from "../prepared-tracks/prepareCustodyShare";

/**
 * Plan the rigid load course on each holder's shared clock.
 *
 * @see https://stacks.cdc.gov/view/cdc/213018
 * @see https://www.ferno.com/product/paraguard%E2%84%A2-excel-rescue-stretcher?hl=en-us
 * @see https://github.com/blender/blender/blob/2cf106e232cc15a1ce7848a16ec3a9c09bcc17ed/source/blender/blenkernel/intern/constraint.cc#L1137-L1142
 */
export function prepareHumanWorkLoadCarry(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanTasks.ICarryWorkLoad>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const {
    load, frame, departure, arrival, holders, route, travelSeconds, settleSeconds,
  }: AutoMovieMotionHumanTasks.ICarryWorkLoad = context.params;
  const phases: IAutoMovieMotionHumanPhases<AutoMovieMotionHumanTasks.WorkCarryInstant> =
    AutoMovieMotionHumanPhases.sequence(context, {
      phases: [
        { name: "carry", length: travelSeconds, fixed: true },
        { name: "carried", length: settleSeconds, fixed: true },
      ],
    });
  AutoMovieMotionHumanEntry.base(context, ["standing"]);
  AutoMovieMotionHumanEntry.planted(context);
  const support: ReturnType<typeof AutoMovieMotionHumanBase.travel> = route === undefined
    ? { success: true, value: AutoMovieMotionHumanBase.entered(context, { phases }) }
    : AutoMovieMotionHumanBase.travel(context, {
        ...route,
        phases,
        armSwing: 0,
        start: "carry",
        end: "carried",
      });
  return prepareHumanSupportedAction(context, phases, support, (base) => AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [
      prepareCustodyShareResult(
        AutoMovieMotionHumanAuthoring.over(context, [base]),
        {
          phases,
          prop: load,
          frame,
          holders,
          path: [
            { time: "carry", pose: departure },
            { time: "carried", pose: arrival },
          ],
        },
      ),
    ],
    decisive: "carried",
    family: "carryWorkLoad",
    interrupts: defineHumanCuts({
      rows: [
        {
          target: "any",
          window: { start: 1, end: 1 },
          keep: ["stanceFoot", "grip"],
        },
      ],
    }),
  }));
}
