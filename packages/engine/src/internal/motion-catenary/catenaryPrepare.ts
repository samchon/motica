import type {
  IAutoMovieMotionCatenary,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionCatenary } from "../../motion/AutoMovieEngineMotionCatenary";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { prepareDoubled } from "./prepareDoubled";
import { prepareSlack } from "./prepareSlack";
import { prepareTaut } from "./prepareTaut";

/**
 * Prepare a line between fixed endpoints.
 */
export function catenaryPrepare(
  props: IAutoMovieMotionCatenary.IProps,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionCatenary.ICurve, never>
  | IKernelRefusal<AutoMovieEngineMotionCatenary.RefusalKind> {
  const from: IAutoMovieVector3 = AutoMovieEngineVector3.copy(props.from);
  const to: IAutoMovieVector3 = AutoMovieEngineVector3.copy(props.to);
  const length: number = props.length;
  if (length <= 0)
    return refuseKernel(
      "length",
      "length",
      length,
      "Give a positive length in metres.",
    );
  const delta: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(to, from);
  const { y: vertical }: IAutoMovieVector3 = delta;
  const horizontal: number = Math.hypot(delta.x, delta.z);
  const chord: number = Math.hypot(horizontal, vertical);
  // The chord can overflow.
  if (chord === Infinity)
    return refuseKernel(
      "span",
      "span",
      chord,
      "Give finite endpoints at a finite distance.",
    );
  if (length < chord)
    return refuseKernel(
      "span",
      "length",
      length,
      "Use at least the distance between the endpoints.",
      { minimum: chord, unit: "m" },
    );

  const curve: AutoMovieEngineMotionCatenary.ICurve | null =
    length === chord
      ? prepareTaut(from, to, delta, length)
      : horizontal === 0
        ? prepareDoubled(from, to, vertical, length)
        : prepareSlack(from, to, delta, horizontal, chord, length);
  // The lowest point can overflow.
  if (curve === null || Math.abs(curve.lowest.y) === Infinity)
    return refuseKernel(
      "precision",
      "length",
      length,
      "Use a representable span and slack length.",
    );
  return { success: true, value: curve };
}
