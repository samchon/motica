import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { unsupported } from "./unsupported";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { shift as humanPhysicsShift } from "../human-physics-2/shift";
import type { IBalanced as IHumanPhysicsBalanced } from "./IBalanced";
import type { ILaw as IHumanPhysicsLaw } from "./ILaw";

/**
 * Admit absent and zero-weight requests on a planner whose contact
 * constraints own all movable parts.
 */
export function fixed(
  params: IHumanPhysicsBalanced,
  reason: string,
  law?: IHumanPhysicsLaw,
): IAutoMovieResult<null, IAutoMovieMotionError> {
  const request: ReturnType<typeof humanPhysicsShift> = humanPhysicsShift(params, law);
  if (!request.success) return request;
  if (request.value === null || request.value.weight <= 0)
    return { ...request, value: null };
  return withContactWarnings(unsupported(request.value.by, reason), request);
}
