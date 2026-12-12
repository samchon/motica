import type {
  IAutoMovieHumanGlutealCut,
  IAutoMovieGeometryError,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanGlutealCutCreate } from "../internal/trunk/gluteal-cut/humanGlutealCutCreate";
import { humanGlutealCutRecords } from "../internal/trunk/gluteal-cut/humanGlutealCutRecords";

/** Original horizontal cuts of the same leg field consumed by the pelvis. */
export namespace AutoMovieHumanGlutealCut {
  /**
   * Preserve the existing point-only consumer without preparing another field
   * or solving another cut.
   */
  export function create(
    part: IAutoMovieViewPart,
    y: number,
    count: number,
  ): IAutoMovieHumanGlutealCut.CreateResult {
    return humanGlutealCutCreate(part, y, count);
  }

  /**
   * Read one regular world-Y cut with its actual X/Z and source chart.
   * Named/critical/cap partitions and bounded discovery retain explicit
   * missing, multiple and tangent cases. These sampled points certify neither a
   * whole continuous cut nor a final blended-skin tape. Missing physical
   * derivatives remain unavailable when transversality must be checked.
   * Discovery reads only the identical native point; the accepted crossing
   * still requires the original WorldJet and its unchanged transversality
   * test.
   */
  export function records(
    part: IAutoMovieViewPart,
    y: number,
    count: number,
  ): IAutoMovieResult<IAutoMovieHumanGlutealCut.IPoint[], IAutoMovieGeometryError, null> {
    return humanGlutealCutRecords(part, y, count);
  }
}
