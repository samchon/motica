import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanHand,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IStraightDigit } from "./IStraightDigit";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Bind the wrist calculation to the digits present in the turned hand. */
export function pressWristReader(
  digits: readonly IStraightDigit[],
  props: Pick<IAutoMovieMotionHumanHand.IPressWrist, "side" | "hover">,
): (press: IAutoMovieMotionHumanHand.ISitePress) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  return (
    press: IAutoMovieMotionHumanHand.ISitePress,
  ): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> => {
    const digit: IStraightDigit | undefined = digits.find(
      (straight: IStraightDigit): boolean => straight.digit === press.digit,
    );
    if (digit === undefined)
      return refuseHumanMotion({
        kind: "parameter",
        axis: "digit",
        value: press.digit,
        feasible: {
          kind: "alternatives",
          values: digits.map(
            (straight: IStraightDigit): string => straight.digit,
          ),
        },
        reason: `the ${props.side} hand has no ${press.digit} to press with`,
        fix: "press with a digit the hand has",
      });
    const drop: number = props.hover + press.travel;
    const slope: number = AutoMovieEngineVector3.dot(digit.along, press.normal);
    const tangentSquared: number =
      drop * drop * Math.max(0, 1 - slope * slope);
    const advance: number =
      digit.length -
      drop * slope -
      Math.sqrt(Math.max(0, digit.length * digit.length - tangentSquared));
    return { success: true, value: AutoMovieEngineVector3.subtract(
      AutoMovieEngineVector3.addScaled(
        AutoMovieEngineVector3.addScaled(
          press.point,
          press.normal,
          props.hover,
        ),
        digit.along,
        advance,
      ),
      digit.surface,
    ) };
  };
}
