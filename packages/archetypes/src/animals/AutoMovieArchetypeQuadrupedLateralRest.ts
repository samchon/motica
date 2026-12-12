import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { planQuadrupedLateralRestArchetype } from "../internal/articulated-placement/planQuadrupedLateralRestArchetype";
import type { AutoMovieArchetypeQuadrupedLateralRestPlan } from "./AutoMovieArchetypeQuadrupedLateralRestPlan";
import type { AutoMovieArchetypeQuadrupedRestPlan } from "./AutoMovieArchetypeQuadrupedRestPlan";

/** Deterministic lateral-rest planning for a quadruped. */
export namespace AutoMovieArchetypeQuadrupedLateralRest {
  /**
   * Insert a supported lateral hold and authored roll into a sternal rest clip.
   * Lateral and sternal rest are distinct observed postures. Durations, roll
   * angle and side travel are authored rather than fitted to those
   * observations. https://pmc.ncbi.nlm.nih.gov/articles/PMC13491436/
   *
   * @param animal The rigged animal and attached geometry to support.
   * @param restParams The existing sternal plan and its complete carrier
   *   bindings.
   * @param params Explicit rolling shape, direction and durations for this
   *   take.
   * @returns One seekable rest performance with the lateral and return cues on
   *   its own clock. A refusal retains the admitted sternal clip when one is
   *   available.
   */
  export function plan<Id extends string, D extends string>(
    animal: AutoMovieArchetype<Id, D>,
    restParams: AutoMovieArchetypeQuadrupedRestPlan.IParams,
    params: AutoMovieArchetypeQuadrupedLateralRestPlan.IParams,
  ): IAutoMovieResult<
    AutoMovieArchetypeQuadrupedLateralRestPlan.IClip<Id, D>,
    IAutoMovieArchetypeError,
    AutoMovieArchetypeQuadrupedRestPlan.IClip<Id, D> | null
  > {
    return planQuadrupedLateralRestArchetype<Id, D>(animal, restParams, params);
  }
}
