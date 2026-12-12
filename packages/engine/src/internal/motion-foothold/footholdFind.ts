import type { IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieEngineMotionFoothold } from "../../motion/AutoMovieEngineMotionFoothold";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { prepareFootholdAtPoint } from "../motion-stance/prepareFootholdAtPoint";
import { refuseKernel } from "../motion-validation/refuseKernel";

/**
 * Admit the requested point as the sole's origin.
 */
export function footholdFind(
  props: AutoMovieEngineMotionFoothold.IProps,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionFoothold.IFoothold, never>
  | IKernelRefusal<AutoMovieEngineMotionFoothold.RefusalKind> {
  const { radius, near }: AutoMovieEngineMotionFoothold.IProps = props;
  const prepared: ReturnType<typeof prepareFootholdAtPoint> =
    prepareFootholdAtPoint(props);
  if (!prepared.success) return prepared;
  if (radius < 0)
    return refuseKernel(
      "radius",
      "radius",
      radius,
      "use a nonnegative radius",
      { minimum: 0, unit: "m" },
    );
  const result: ReturnType<typeof prepared.value> =
    prepared.value(near.x, near.z);
  if (result.success || radius === 0) return result;
  return refuseKernel(
    "search",
    "radius",
    radius,
    `the requested point failed ${result.type}; give another point explicitly`,
  );
}
