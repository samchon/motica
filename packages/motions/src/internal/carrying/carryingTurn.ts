import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanStep,
} from "../../authoring/index";
import type { AutoMovieMotionHumanCarrying } from "../../carrying/AutoMovieMotionHumanCarrying";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { INTERRUPTS } from "./INTERRUPTS";
import type { Instant } from "./Instant";

/**
 * Turn in place with a rigid prop held in both hands: the stepping turn of
 * `AutoMovieMotionHumanLocomotion.turnInPlace` over the authored seconds, the
 * prop kept where it rode on the body at entry, in the performer's root frame.
 */
export function carryingTurn(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanCarrying.ITurn>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const { prop, leftSite, rightSite, facing, seconds, hold }: AutoMovieMotionHumanCarrying.ITurn =
    context.params;
  const entered: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!entered.success) return entered;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const travel: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("seconds", seconds, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
  });
  if (!travel.success) return travel;
  const resting: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", hold ?? 0, {
    kind: "range", minimum: 0, maximum: null, unit: "s",
  });
  if (!resting.success) return resting;
  const pose: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareRelative>> =
    AutoMovieMotionHumanFrame.prepareRelative(context, {
      target: { type: "root", entity: prop }, in: { type: "root" },
    })(0);
  if (!pose.success) return pose;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Instant>> = AutoMovieMotionHumanPhases.sequenceResult<Instant>(
    context,
    {
      phases: [
        { name: "travel", length: travel.value, fixed: true, event: false },
        {
          name: "arrive",
          length: resting.value,
          fixed: true,
        },
      ],
    },
  );
  if (!clock.success) return withContactWarnings(clock, pose);
  const phases: IAutoMovieMotionHumanPhases<Instant> = clock.value;
  const support: ReturnType<typeof AutoMovieMotionHumanStep.locomote<Instant>> = AutoMovieMotionHumanStep.locomote<Instant>(
    context,
    { phases, start: "travel", end: "arrive", mode: "walk", facing, turn: "step" },
  );
  return prepareHumanSupportedAction(context, phases, withContactWarnings(support, pose, clock), (
    base: IAutoMovieMotionHumanPreparedPart,
  ): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => {
    const carried: ReturnType<typeof AutoMovieMotionHumanCustody.share<Instant>> =
      AutoMovieMotionHumanCustody.share<Instant>(
        AutoMovieMotionHumanAuthoring.over(context, [base]),
        {
          phases,
          prop,
          frame: { type: "root" },
          holders: [
            { side: "left", site: leftSite },
            { side: "right", site: rightSite },
          ],
          path: [
            {
              time: "start",
              pose: pose.value,
            },
          ],
          recourse: [],
        },
      );
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [carried],
      interrupts: INTERRUPTS,
    });
  });
}
