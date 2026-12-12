import { AutoMovieEngineViolationCollector } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieRigidTransform } from "@automovie/interface";

import type { Endpoint } from "./Endpoint";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Require a unit rotation before quaternion products.
 */
export function checkFrame(
  admission: AutoMovieEngineViolationCollector,
  endpoint: Endpoint,
  frame: IAutoMovieRigidTransform,
  t: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  admission.unitQuaternion("rotation", frame.rotation, "Support rotation");
  if (admission.items.length !== 0)
    return refuseHumanMotion({
      kind: "base",
      axis: endpoint.axis,
      value: t,
      feasible: null,
      reason: "A support frame has a non-unit rotation",
      fix: "Provide unit quaternions on the film clock",
    }, t);
  return { success: true, value: undefined };
}
