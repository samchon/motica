import type { AutoMovieRenderInspectionGeometry } from "../../scene/AutoMovieRenderInspectionGeometry";
import type { ICollisionSolid } from "./ICollisionSolid";
import type { IFindCollisionWitnessProps } from "./IFindCollisionWitnessProps";

/**
 * One direction of a collision witness search: the moving part, the holding
 * part and their surfaces and solid.
 */
export interface ISearchDirection {
  mover: string;
  holder: string;
  source: AutoMovieRenderInspectionGeometry.IPartSurface;
  posed: AutoMovieRenderInspectionGeometry.ISurface;
  solid: ICollisionSolid;
  allowance: IFindCollisionWitnessProps["allowance"];
  observeAllowed?: IFindCollisionWitnessProps["observeAllowed"];
  budget: IFindCollisionWitnessProps["budget"];
  /**
   * Symmetric separation margin already proven between the pair's two closed
   * boundary surfaces during an earlier direction of the same witness search.
   */
  separatedMargin?: number;
  /** Callback recording a newly proven symmetric boundary separation margin. */
  onSeparated?: (margin: number) => void;
}
