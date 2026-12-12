import type { IAutoMovieSolidCycle } from "../construction/IAutoMovieSolidCycle";
import type { IAutoMovieSolidMesh } from "../construction/IAutoMovieSolidMesh";
import type { IAutoMovieGeometryError } from "./IAutoMovieGeometryError";

/**
 * A planned triangle whose interior probe the keep predicate refused, so the
 * plan would cover a part of the chart outside the kept source partition.
 */
export interface IAutoMovieSolidMeshPlanPartitionError extends IAutoMovieGeometryError {
  /** Discriminant: a triangle left the kept source partition. */
  readonly type: "partition";

  /** The native-chart point the keep predicate refused. */
  readonly probe: IAutoMovieSolidCycle.IChartPoint;

  /** Source membership read at this probe by a face's published grid. */
  readonly membership?: IAutoMovieSolidMesh.IMembership;
}
