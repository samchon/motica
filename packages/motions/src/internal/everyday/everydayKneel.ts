import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieMotionHumanKneel,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { UPPER_BODY_YIELDS } from "../entry-support/UPPER_BODY_YIELDS";
import { KNEEL_BALANCE } from "./KNEEL_BALANCE";
import { KNEEL_INTERRUPTS } from "./KNEEL_INTERRUPTS";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/**
 * Lower onto the requested knee support, hold, and rise if requested.
 */
export function everydayKneel(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKneel.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const kneel: ReturnType<typeof AutoMovieMotionHumanBase.prepareKneelTransition> =
    AutoMovieMotionHumanBase.prepareKneelTransition(context, context.params);
  if (kneel.value === null) return noHumanMotionValue(kneel);
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    ...kneel.value,
    base: { ...kneel, value: kneel.value.base },
    parts: [],
    ...(kneel.success
      ? { yields: UPPER_BODY_YIELDS, interrupts: KNEEL_INTERRUPTS, balance: KNEEL_BALANCE }
      : {}),
  });
}
