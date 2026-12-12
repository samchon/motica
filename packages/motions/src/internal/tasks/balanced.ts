import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanWipe,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBalance } from "../../authoring/AutoMovieMotionHumanBalance";
import { bound } from "./bound";

/**
 * The authored balance, kept by its part from the palm's landing to its lift
 * or the author's own events; none unless the author asks.
 */
export function balanced(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanWipe.IParams>,
  phases: IAutoMovieMotionHumanPhases<string>,
  arm: IAutoMovieMotionHumanPreparedPart,
): IAutoMovieMotionHumanAuthoring.IPartOutcome[] {
  const balance: IAutoMovieMotionHumanBalance | undefined =
    context.params.balance;
  if (balance === undefined) return [];
  const start: ReturnType<typeof bound> = bound(balance.from, "strokeStart", "balance.from");
  const end: ReturnType<typeof bound> = bound(balance.to, "strokeEnd", "balance.to");
  if (!start.success || !end.success) return [
    ...(start.success ? [] : [start]),
    ...(end.success ? [] : [end]),
  ];
  return [
    AutoMovieMotionHumanBalance.keep(
      AutoMovieMotionHumanAuthoring.over(context, [arm]),
      {
        phases,
        ...(balance.by === undefined ? {} : { by: balance.by }),
        start: start.value,
        end: end.value,
      },
    ),
  ];
}
