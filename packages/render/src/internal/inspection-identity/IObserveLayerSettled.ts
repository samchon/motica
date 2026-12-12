import type { IAutoMovieSceneCollision } from "@automovie/interface";

import type { AutoMovieRenderInspectionGeometry } from "../../scene/AutoMovieRenderInspectionGeometry";
import type { IFindCollisionWitnessProps } from "../collision-inspection/IFindCollisionWitnessProps";
import type { IAtOutcome } from "./IAtOutcome";

/**
 * Already-collected parts, solid memo and settled static pair outcomes of one
 * layer evaluated under unbounded limits, reusable by same-frame and next-frame
 * motion observation.
 */
export interface IObserveLayerSettled {
  readonly layerId: string;
  readonly localSeconds: number;
  readonly collected: AutoMovieRenderInspectionGeometry.IResult;
  readonly solidOf: IFindCollisionWitnessProps["solidOf"];
  /** The exact local allowances for this placed sample. */
  readonly allowances?: readonly IAutoMovieSceneCollision.IAllowance[];
  /**
   * Non-clear outcomes keyed by `${min(a,b)}\u0000${max(a,b)}`. Present only
   * when the layer's broadphase completed without exhausting its budget.
   */
  readonly settledOutcomes?: ReadonlyMap<string, IAtOutcome>;
}
