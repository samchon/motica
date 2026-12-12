import type { IAutoMovieSceneCollision } from "@automovie/interface";

import type { AutoMovieRenderInspectionGeometry } from "../../scene/AutoMovieRenderInspectionGeometry";
import type { IFindCollisionWitnessProps } from "./IFindCollisionWitnessProps";

/**
 * One hit and the frame state that decides it.
 */
export interface IResolveCollisionHitProps {
  /**
   * The Engine search's observation of the pair.
   */
  readonly hit: IAutoMovieSceneCollision.IFinding;
  /**
   * Lazy drawn surfaces by part.
   */
  readonly surfaces: AutoMovieRenderInspectionGeometry.IResult["surfaces"];
  /**
   * Memoized solid of a part.
   */
  readonly solidOf: IFindCollisionWitnessProps["solidOf"];
  /**
   * The layer's named windows.
   */
  readonly allowances: readonly IAutoMovieSceneCollision.IAllowance[];
  /**
   * Layer-local seconds of the placement.
   */
  readonly seconds: number;
  /**
   * How far, metres, the pair may pass into each other and rest in contact:
   * the give of the jointed body owning both parts
   * (`collectCollisionParts.give`), zero for any other pair.
   */
  readonly give: number;
  /**
   * Comparisons and triangle visits the observation may still spend.
   */
  readonly budget: IFindCollisionWitnessProps["budget"];
  /**
   * The margin at which the pair's rigid separation proofs already failed;
   * see `IFindCollisionWitnessProps.rejected`.
   */
  readonly rejected?: number;
}
