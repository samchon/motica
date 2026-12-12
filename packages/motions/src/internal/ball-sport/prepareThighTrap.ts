import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanThighTrap,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import type { IThighTrapPlan } from "./IThighTrapPlan";
import { planThighTrap } from "./planThighTrap";

/** Prepare a one-leg reception against the raised thigh's collider. */
export function prepareThighTrap(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanThighTrap>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const planned: ReturnType<typeof planThighTrap> = planThighTrap(context);
  if (!planned.success) return planned;
  const { phases, support, strike }: IThighTrapPlan = planned.value;
  const prepared: ReturnType<typeof prepareHumanSupportedAction> = prepareHumanSupportedAction(
    context,
    phases,
    AutoMovieMotionHumanBase.support(context, support),
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => {
      const ball: ReturnType<typeof AutoMovieMotionHumanCustody.strike> = AutoMovieMotionHumanCustody.strike(
        AutoMovieMotionHumanAuthoring.over(context, [base]),
        strike,
      );
      return AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: [ball],
        family: "thighTrap",
        decisive: strike.time,
      });
    },
  );
  return planned.warnings === undefined ? prepared : {
    ...prepared,
    warnings: [...planned.warnings, ...(prepared.warnings ?? [])],
  };
}
