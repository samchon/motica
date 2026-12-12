import type {
  IAutoMovieMotionHumanPerformanceHold,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { prepareDeclared } from "./prepareDeclared";

/**
 * A prop's world frame at a film second (`HumanPerformanceRead.prepareProp`).
 *
 * @param self The performance's state.
 * @param subject The prop.
 * @returns The reader of its frame at a film second, with the performer
 * reading the prop and their own bones, for a prop they may carry.
 * @throws {Error} If the selected socket chain revisits a prop at the
 * same film second.
 */
export function prepareProp(
  self: IHumanPerformanceState,
  subject: string,
): (
  t: number,
  own?: IAutoMovieMotionHumanPerformanceHold.IPropOwn,
) => IAutoMovieRigidTransform {
  const declared: () => IAutoMovieMotionHumanPerformanceState.IPropState =
    prepareDeclared(self, subject);
  return (
    t: number,
    own?: IAutoMovieMotionHumanPerformanceHold.IPropOwn,
  ): IAutoMovieRigidTransform => declared().frame(t, own);
}
