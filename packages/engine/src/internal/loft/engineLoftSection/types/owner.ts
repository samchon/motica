import type {
  IAutoMovieLoftChain,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../../../geometry-result/refuseGeometry";
import { active } from "../../engineLoftSectionConnect/active";
import { endpoint as readEndpoint } from "../../engineLoftSectionSource/endpoint";
import { validate } from "../../engineLoftSectionSource/validate";
import { readLoftChainLayerBracket } from "../../loftChainSampling";
import { admitLayerStation } from "../../loftChainSampling/admitLayerStation";
import type { Owner } from "../Owner";

/**
 * Select the admitted section owner of a station.
 *
 * Validates explicit ownership before choosing the span law. Returns `null`
 * without an owner.
 */
export function owner(
  chain: IAutoMovieLoftChain,
  station: number,
): IAutoMovieResult<Owner | null, IAutoMovieGeometryError, null> {
  const admitted = admitLayerStation(chain, station);
  if (!admitted.success) return admitted;
  const [lo, hi]: [number, number] = readLoftChainLayerBracket(chain, station);
  const source = validate(chain, lo, hi);
  if (!source.success) return source;
  const result = active(chain, station);
  if (!result.success) return result;
  const span = result.value;
  if (span !== null)
    return { success: true, value: span.kind === "basis" ? null : { kind: "span", span } };
  const layer: IAutoMovieLoftChain.ILayer | undefined = chain.layers.find(
    (value: IAutoMovieLoftChain.ILayer): boolean => value.y === station,
  );
  if (layer !== undefined) {
    const endpoint = readEndpoint(layer);
    if (!endpoint.success) return endpoint;
    if (endpoint.value !== null)
      return { success: true, value: { kind: "family", field: endpoint.value.field } };
  }
  if (
    chain.layers[lo] !== layer &&
    chain.layers[hi] !== layer &&
    (chain.layers[lo]!.sectionSource !== undefined ||
      chain.layers[hi]!.sectionSource !== undefined)
  )
    return refuseGeometry(
      "surface",
      "An explicit native boundary has no declared adjoining generating field.",
      { path: "$input.sectionSpans", value: station },
    );
  return { success: true, value: source.value === null ? null : { kind: "source", data: source.value.data } };
}
