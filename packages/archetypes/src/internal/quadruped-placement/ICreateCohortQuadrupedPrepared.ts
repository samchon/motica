import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { CreateCohortQuadrupedAddition } from "./CreateCohortQuadrupedAddition";
import type { IQuadrupedLeadPlan } from "./IQuadrupedLeadPlan";

/**
 * One admitted profile and its fixed-size physical addition plans.
 */
export interface ICreateCohortQuadrupedPrepared {
  /**
   * The same profile is reused by selected model construction.
   */
  body: AutoMovieArchetypeQuadrupedBody.IBody;
  /** The same rig supplies equipment admission and selected model emission. */
  rig: AutoMovieArchetypeQuadrupedBody.IRig;
  /**
   * Non-emitting collar/lead plan, absent when none was requested.
   */
  lead: IQuadrupedLeadPlan | undefined;
  /**
   * Non-emitting species/equipment preparation, absent when no extra parts
   * exist.
   */
  addition: CreateCohortQuadrupedAddition | undefined;
}
