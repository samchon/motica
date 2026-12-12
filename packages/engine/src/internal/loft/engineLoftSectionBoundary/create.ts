import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type {
  IAutoMovieLoftSectionBoundary,
  IAutoMovieLoftSectionBoundaryControls,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { CHAIN } from "./CHAIN";
import { chained } from "./chained";
import { control } from "./control";
import { copy } from "./copy";
import { transform } from "./transform";
import { valid } from "./valid";

/**
 * Bridge two section endpoints by a scalar Hermite law.
 *
 * Refuses chain sources, inverted stations and endpoints without scalar
 * second-order jets.
 */
export function create(
  first: IAutoMovieLoftSectionBoundary.IEnd,
  last: IAutoMovieLoftSectionBoundary.IEnd,
): IAutoMovieResult<IAutoMovieLoftSectionBoundary.IBridge, IAutoMovieGeometryError, null> {
  if (chained(first.inputs) || chained(last.inputs))
    return refuseGeometry("surface", CHAIN);
  if (
    last.station <= first.station ||
    !valid(first.inputs) ||
    !valid(last.inputs)
  )
    return refuseGeometry("surface", "A native continuation needs two increasing stations and actual positive extent/effective shoulder source2.");
  const a: IAutoMovieLoftSectionBoundaryControls = transform(first.inputs);
  const b: IAutoMovieLoftSectionBoundaryControls = transform(last.inputs);
  if (!control(a) || !control(b))
    return refuseGeometry("surface", "The native continuation's log/logit endpoint2 is not finitely representable.");
  return {
    success: true,
    value: {
      kind: "native",
      ends: [
        { station: first.station, inputs: copy(first.inputs) },
        { station: last.station, inputs: copy(last.inputs) },
      ],
      controls: [a, b],
    },
  };
}
