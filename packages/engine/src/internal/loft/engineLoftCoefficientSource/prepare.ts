import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type {
  IAutoMovieConstructionOutlineParameter,
  IAutoMovieLoftChain,
  IAutoMovieLoftCoefficientSource,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { at } from "../../curve/engineViewParameter/at";
import { contains } from "../../curve/engineViewParameter/contains";
import { prepare as prepareParameter } from "../../curve/engineViewParameter/prepare";
import { closed } from "../engineLoftChain/closed";
import { readLoftSeamCurvatures } from "../loftSeamSpline/readLoftSeamCurvatures";
import { readLoftSeamSlopes } from "../loftSeamSpline/readLoftSeamSlopes";
import { forward } from "./forward";
import { poleStation } from "./poleStation";

/**
 * Attach a coefficient source to a capped chain from its pole parameter.
 *
 * Refuses a parameter without a pole or with poles that differ from the chain's
 * closed ends.
 */
export function prepare(
  chain: IAutoMovieLoftChain,
  parameter: IAutoMovieConstructionOutlineParameter,
): IAutoMovieResult<IAutoMovieLoftChain, IAutoMovieGeometryError, null> {
  const prepared: IAutoMovieResult<
    IAutoMovieConstructionOutlineParameter | undefined,
    IAutoMovieGeometryError,
    null
  > = prepareParameter(parameter);
  if (!prepared.success) return prepared;
  const admitted: IAutoMovieConstructionOutlineParameter | undefined =
    prepared.value;
  if (admitted === undefined)
    return refuseGeometry("surface", "a capped coefficient source needs a pole parameter");
  const bottom: number | undefined = poleStation(admitted, "bottom");
  const top: number | undefined = poleStation(admitted, "top");
  if (
    (bottom !== undefined) !==
      closed(chain, "bottom") ||
    (top !== undefined) !== closed(chain, "top")
  )
    return refuseGeometry("surface", "coefficient parameter endpoints do not match the chain's actual closing ends");
  const width: number = chain.layers[0]!.coefficients.length;
  const stations: number[] = [
    ...(bottom === undefined ? [] : [bottom]),
    ...chain.layers.map(
      (layer: IAutoMovieLoftChain.ILayer): number => layer.y,
    ),
    ...(top === undefined ? [] : [top]),
  ];
  const values: (readonly number[])[] = [
    ...(bottom === undefined ? [] : [new Array<number>(width).fill(0)]),
    ...chain.layers.map(
      (layer: IAutoMovieLoftChain.ILayer): readonly number[] =>
        layer.coefficients,
    ),
    ...(top === undefined ? [] : [new Array<number>(width).fill(0)]),
  ];
  // A station outside the parameter's domain has no coordinate.
  if (
    !stations.every((station: number): boolean =>
      contains(admitted, station),
    )
  )
    return refuseGeometry("surface", "coefficient source parameters do not increase through intervals");
  const coordinates: number[] = stations.map((station: number): number =>
    at(admitted, station),
  );
  if (
    !coordinates.every(
      (coordinate: number, k: number): boolean =>
        k === 0 || coordinate > coordinates[k - 1]!,
    )
  )
    return refuseGeometry("surface", "coefficient source parameters do not increase through intervals");
  const curvatures: number[][] = readLoftSeamCurvatures(coordinates, values);
  const slopes: number[][] = readLoftSeamSlopes(
    coordinates,
    values,
    curvatures,
  );
  function end(index: number): IAutoMovieLoftCoefficientSource.IEnd {
    return {
      station: stations[index]!,
      value: values[index]!,
      slope: slopes[index]!,
      curvature: curvatures[index]!,
    };
  }
  const ends: IAutoMovieLoftCoefficientSource.IEnds = {
    ...(bottom === undefined ? {} : { bottom: end(0) }),
    ...(top === undefined ? {} : { top: end(stations.length - 1) }),
  };
  const layers: IAutoMovieLoftChain.ILayer[] = [];
  for (let k: number = 0; k < chain.layers.length; k++) {
    const layer: IAutoMovieLoftChain.ILayer = chain.layers[k]!;
    const index: number = k + (bottom === undefined ? 0 : 1);
    const change: [number, number] | null = forward(admitted, layer.y);
    if (change === null)
      return refuseGeometry("surface", `principal layer ${layer.y} has no station coefficient 2-jet`);
    const first: number[] = slopes[index]!.map(
      (value: number): number => value * change[0],
    );
    const second: number[] = curvatures[index]!.map(
      (value: number, j: number): number =>
        value * change[0] * change[0] + slopes[index]![j]! * change[1],
    );
    layers.push({
      ...layer,
      slopes: first,
      curvatures: second,
      coefficientSource: {
        parameter: admitted,
        slopes: slopes[index]!,
        curvatures: curvatures[index]!,
        ends,
      },
    });
  }
  return { ...prepared, value: { ...chain, layers } };
}
