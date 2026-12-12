import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPickUp,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { readHumanOccupiedHand } from "../law/refuseHumanOccupiedHand";
import type { IPickUpLift } from "./IPickUpLift";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Admit the lift for the hand taking the grip, before choosing a grasp. */
export function resolvePickUpLift(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPickUp.IParams>,
  side: AutoMovieHumanSide,
): IAutoMovieResult<IPickUpLift, IAutoMovieMotionError, null> {
  const { lift, prop }: IAutoMovieMotionHumanPickUp.IParams = context.params;
  const other: AutoMovieHumanSide = side === "left" ? "right" : "left";
  const held = context.entry.holds[side];
  if (held !== undefined && held !== prop)
    return readHumanOccupiedHand(
      "pickUp",
      side,
      held,
      context.entry.holds[other] !== undefined,
      undefined,
      context.offset,
    );
  if (context.entry.holds[other] === prop) {
    if (lift !== undefined && lift !== 0)
      return refuseHumanMotion({
        kind: "parameter",
        axis: "lift",
        value: lift,
        feasible: { kind: "range", minimum: 0, maximum: 0, unit: "m" },
        reason: `the ${other} hand already carries ${prop}, so the ${side} hand only steadies it`,
        fix: "leave the lift out, or let the carrying hand lift it",
      }, context.offset);
    return { success: true, value: { height: 0, defaults: [] } };
  }
  const height: IAutoMovieMotionHumanDefault.INumbered | undefined = lift === undefined
    ? AutoMovieMotionHumanDefaults.number(context, { key: "lift.height" })
    : undefined;
  const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("lift", lift ?? height!.value, {
    kind: "range", minimum: 0, maximum: null, unit: "m",
  });
  if (!admitted.success) return admitted;
  return { ...admitted, value: { height: admitted.value, defaults: height === undefined ? [] : [height.use] } };
}
