import type { IAutoMovieMotionHumanBody, IAutoMovieResolvedBones } from "@automovie/interface";

/** A bound body together with the reader of its displayed bone transforms. */
export interface IReferencePlacedBody {
  body: IAutoMovieMotionHumanBody;
  bones: (t: number) => IAutoMovieResolvedBones;
}
