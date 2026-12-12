import type { IAutoMoviePhysicalCoupledTargetFit } from "../physics/IAutoMoviePhysicalCoupledTargetFit";
import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";
import type { IAutoMovieErrorLocation } from "./IAutoMovieErrorLocation";

/** A coupled group was refused or could not fit at its physical interval. */
export interface IAutoMoviePhysicalCoupledTargetError
  extends IAutoMovieErrorBase<"physical-coupled-target", IAutoMoviePhysicalCoupledTargetFit.IFailure["kind"]> {
  /** The interval, members and premise or measured residuals of the failed fit. */
  readonly value: IAutoMoviePhysicalCoupledTargetFit.IFailure;
  /** The physical time of the failure within the owning playback. */
  readonly location: IAutoMovieErrorLocation &
    Required<Pick<IAutoMovieErrorLocation, "filmTime">>;
}
