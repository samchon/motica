import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformanceSoft,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieResult,
} from "@automovie/interface";

import { findHumanProp } from "../action-placement";
import {
  refuseRigidHumanPerformanceProp as refuseRigid,
} from "../human-performance-reading/refuseRigidHumanPerformanceProp";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";

/** Read the previously prepared soft result or tell the author why the prop cannot supply it. */
export function readSolvedHumanSoftProp(
  state: IHumanPerformanceState,
  subject: string,
): IAutoMovieResult<IAutoMovieMotionHumanPerformanceSoft.ISolved, IAutoMovieMotionError, IAutoMovieMotionHumanPerformanceSoft.ISolved | null> {
  const found: IAutoMovieMotionHumanPerformanceState.IPropState | undefined =
    findHumanProp(state, subject);
  if (found?.soft !== undefined) return found.soft;
  if (found?.prop.soft === undefined) return refuseRigid(state, subject);
  throw new Error(`Soft prop ${subject} has not been prepared`);
}
