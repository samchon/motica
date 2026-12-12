import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { IEquineStanceRowsPlan } from "./IEquineStanceRowsPlan";

/**
 * One stance response's phases on the film clock.
 */
export interface IEquineStanceArchetypeSpan<
  Id extends string,
  D extends string,
> {
  /** The response's plan. */
  plan: IEquineStanceRowsPlan;

  /** The film second its hold starts. */
  held: number;

  /** The film second its exit starts. */
  settle: number;

  /** The film second its exit ends. */
  end: number;

  /** The pose admitted at the entry's end, reused through the hold. */
  entryPose: AutoMovieArchetype<Id, D> | undefined;

  /** The standing pose after a response that moved the hooves, if any. */
  stood: AutoMovieArchetype.IAdmission<AutoMovieArchetype<Id, D>> | undefined;
}
