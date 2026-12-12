import type { IQuadrupedForeAttachment } from "../quadruped-anatomy/IQuadrupedForeAttachment";
import type { IQuadrupedForeSolution } from "../quadruped-anatomy/IQuadrupedForeSolution";
import type { QuadrupedRidePoseTypesTarget } from "./QuadrupedRidePoseTypesTarget";

/** One forelimb's constraints and exact fit at a requested body height. */
export interface IQuadrupedRideForeTarget {
  target: QuadrupedRidePoseTypesTarget;
  input: Omit<IQuadrupedForeAttachment, "height">;
  fit: (height: number, z?: number) => IQuadrupedForeSolution | undefined;
}
