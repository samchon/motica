import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanSeatedHeelBounce,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanFoot,
  AutoMovieMotionHumanPhases,
} from "../../authoring/index";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { HEEL_BOUNCE_CUTS } from "./HEEL_BOUNCE_CUTS";

/**
 * Raise and return the heel for a stated number of beats while seated.
 */
export function seatedTransitionsSeatedHeelBounce(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSeatedHeelBounce>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { side, count, cadence, amplitude }: IAutoMovieMotionHumanSeatedHeelBounce =
    context.params;
  const timed: ReturnType<typeof AutoMovieMotionHumanFoot.bounceDuration> = AutoMovieMotionHumanFoot.bounceDuration({
    count,
    rate: cadence,
  });
  if (!timed.success) return timed;
  const entered: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["seated"]);
  if (!entered.success) return entered;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const stationary: ReturnType<typeof AutoMovieMotionHumanBase.requireStationarySeatAndFeet> =
    AutoMovieMotionHumanBase.requireStationarySeatAndFeet(context, {
      duration: timed.value,
      reason: "the heel bounce needs a stationary chair and two stationary foot supports",
      fix: "finish sitting with both feet flat before bouncing a heel",
    });
  if (!stationary.success) return stationary;
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<"start" | "bounce" | "end">, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "bounce", length: timed.value, fixed: true, event: false }],
    });
  const warnings: IAutoMovieMotionError[] = [
    ...(timed.warnings ?? []),
    ...(entered.warnings ?? []),
    ...(planted.warnings ?? []),
    ...(stationary.warnings ?? []),
    ...(clock.warnings ?? []),
  ];
  if (!clock.success)
    return warnings.length === 0 ? clock : { ...clock, warnings };
  const phases: IAutoMovieMotionHumanPhases<"start" | "bounce" | "end"> = clock.value;
  const bounce: ReturnType<typeof AutoMovieMotionHumanFoot.bounce<"start" | "bounce" | "end">> =
    AutoMovieMotionHumanFoot.bounce(context, {
      phases,
      side,
      count,
      angle: amplitude,
      start: "start",
      end: "end",
    });
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: {
          ...AutoMovieMotionHumanBase.entered(context, { phases }),
          ends: entered.value,
        },
        parts: [bounce],
        family: "seatedHeelBounce",
        ...(bounce.success ? { decisive: "heelDown", interrupts: HEEL_BOUNCE_CUTS } : {}),
    });
  return warnings.length === 0 ? prepared : {
    ...prepared,
    warnings: [...warnings, ...(prepared.warnings ?? [])],
  };
}
