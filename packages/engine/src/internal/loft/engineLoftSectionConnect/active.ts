import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionConnect,
  IAutoMovieLoftSectionSource,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { endpoint as readEndpoint } from "../engineLoftSectionSource/endpoint";
import { bounds } from "./bounds";

/**
 * Find the section span holding a station.
 *
 * A successful null means no span holds the station.
 */
export function active(
  chain: IAutoMovieLoftChain,
  station: number,
): IAutoMovieResult<IAutoMovieLoftSectionConnect.ISpan | null, IAutoMovieGeometryError, null> {
  for (const [index, span] of (chain.sectionSpans ?? []).entries()) {
    const [first, last]: readonly [number, number] = bounds(span);
    if (last <= first)
      return refuseGeometry("surface", "A present native span has invalid physical bounds.", {
        path: `$input.sectionSpans[${index}]`,
        value: [first, last],
      });
    // A mixed law's opposite law is a view source, read at every station, or an endpoint bound to one of the chain's layers.
    if (span.kind === "mixed" && span.basis.kind === "endpoint") {
      const bound: IAutoMovieLoftSectionSource.IEndpoint = span.basis;
      if (bound.field.kind !== "basis")
        return refuseGeometry(
          "surface",
          "The present mixed law has no complete basis endpoint.",
          { path: `$input.sectionSpans[${index}].basis`, value: bound.binding.station },
        );
      const layer: IAutoMovieLoftChain.ILayer | undefined = chain.layers.find(
        (entry: IAutoMovieLoftChain.ILayer): boolean =>
          entry.y === bound.binding.station,
      );
      if (layer !== undefined) {
        const endpoint = readEndpoint({
          ...layer,
          sectionSource: bound,
        });
        if (!endpoint.success) return endpoint;
      }
    }
    if (station >= first && station <= last) return { success: true, value: span };
  }
  return { success: true, value: null };
}
