import type {
  IAutoMovieRecoveryEventRegion,
  IAutoMovieRecoveryEventRegionCells,
  IAutoMovieRecoveryEventRegionSource,
  IAutoMovieRecoveryEventRegionTopology,
} from "@automovie/interface";

import { createRecoveryEventRegionCells } from "./createRecoveryEventRegionCells";
import { createRecoveryEventRegionPorts } from "./createRecoveryEventRegionPorts";
import { createRecoveryEventRegionSource } from "./createRecoveryEventRegionSource";
import { createRecoveryEventRegionTopology } from "./createRecoveryEventRegionTopology";

/**
 * Prepare private scalar-clipped source-cell observations.
 *
 * The observations are cell ownership and boundary incidence. Each cell is a
 * face's barycentric domain intersected with the query's closed scalar
 * interval; no source triangle array or generated mesh is returned. Original
 * source edges share their declared incidence, while cut edges stay face
 * occurrences, so coincident or parallel cut edges are not welded. Raw and
 * canonical incidence are separate alternatives, not assumed equal. Combining
 * adjacent slabs needs one external owner of their plane strata. Connectivity
 * never establishes a regular or event chart: every component stays
 * unclassified, with all unsupported evidence kept.
 *
 * @param source The vertices in millimetres, the triangles, the canonical
 *   addresses, the scalar heights and the incidence form.
 * @returns A query that answers, for a scalar interval, every face with
 *   `max(height) >= beforeMm` and `min(height) <= afterMm` in original face
 *   order. Discard the source and returned private addresses before engine
 *   publication.
 */
export function createRecoveryEventRegion(
  source: IAutoMovieRecoveryEventRegion.ISource,
): (
  query: IAutoMovieRecoveryEventRegion.IQuery,
) => IAutoMovieRecoveryEventRegion.IResult {
  const prepared: IAutoMovieRecoveryEventRegionSource.IResult =
    createRecoveryEventRegionSource(source);
  return (
    query: IAutoMovieRecoveryEventRegion.IQuery,
  ): IAutoMovieRecoveryEventRegion.IResult => {
    const work: IAutoMovieRecoveryEventRegionCells.IResult =
      createRecoveryEventRegionCells(source, prepared, query);
    const topology: IAutoMovieRecoveryEventRegionTopology.IResult =
      createRecoveryEventRegionTopology(source, prepared, work);
    return createRecoveryEventRegionPorts(
      source,
      prepared,
      work,
      topology,
      query,
    );
  };
}
