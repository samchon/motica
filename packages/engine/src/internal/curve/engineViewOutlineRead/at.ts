import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type {
  IAutoMovieViewOutline,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineNaturalSpline } from "../../../geometry/AutoMovieEngineNaturalSpline";
import { AutoMovieEngineMath } from "../../../math/AutoMovieEngineMath";
import { derivative as derivativeViewHermite } from "../engineViewHermite/derivative";
import { read as readViewHermite } from "../engineViewHermite/read";
import { at as atViewParameter } from "../engineViewParameter/at";
import { contains as containsViewParameter } from "../engineViewParameter/contains";
import { jet as jetViewParameter } from "../engineViewParameter/jet";
import { jetRepresentable as jetRepresentableViewParameter } from "../engineViewParameter/jetRepresentable";
import { valueAt } from "./valueAt";

/** Read the value, parameter jets and any physical station jets. */
export function at(
  outline: IAutoMovieViewOutline.IOutline,
  station: number,
): IAutoMovieResult<IAutoMovieViewOutline.IReading, IAutoMovieGeometryError, null> {
  const { bottom, top }: IAutoMovieViewOutline.IEnds = outline.ends;
  if (!containsViewParameter(outline.parameter, station))
    return refuseGeometry("measurement", `station ${station} overflows inside the source parameter domain`);
  const x: number = atViewParameter(outline.parameter, station);
  const pole: boolean = station === bottom || station === top;
  const polynomial: [number, number, number] | null = pole
    ? null
    : outline.hermite === undefined
      ? AutoMovieEngineNaturalSpline.read(outline.spline, x)
      : readViewHermite(outline.hermite, x);
  const value: number =
    polynomial === null ? valueAt(outline, station, x) : polynomial[0];
  const jet: [number, number] =
    polynomial !== null
      ? [polynomial[1], polynomial[2]]
      : outline.hermite === undefined
        ? AutoMovieEngineNaturalSpline.derivative(outline.spline, x)
        : derivativeViewHermite(outline.hermite, x);
  const change: [number, number] | null = jetViewParameter(
    outline.parameter,
    station,
  );
  let stationJet: [number, number] | null = null;
  let stationJetStatus: IAutoMovieViewOutline.IReading["stationJetStatus"] =
    pole ? "singular-pole" : "singular-parameter";
  if (change !== null && !pole) {
    const representable: boolean =
      jetRepresentableViewParameter(
        outline.parameter,
        station,
      ) &&
      AutoMovieEngineMath.fitsBinary64Product(jet[0], change[0]) &&
      AutoMovieEngineMath.fitsBinary64Product(change[0], change[0]) &&
      AutoMovieEngineMath.fitsBinary64Product(
        jet[1],
        change[0] * change[0],
      ) &&
      AutoMovieEngineMath.fitsBinary64Product(jet[0], change[1]) &&
      Math.abs(jet[1] * change[0] * change[0]) <=
        Number.MAX_VALUE - Math.abs(jet[0] * change[1]);
    if (representable) {
      stationJet = [
        jet[0] * change[0],
        jet[1] * change[0] * change[0] + jet[0] * change[1],
      ];
      stationJetStatus = "regular";
    } else stationJetStatus = "overflowed";
  }
  const [lo, hi]: readonly [number, number] = outline.domain;
  return {
    success: true,
    value: {
      station,
      parameter: x,
      value,
      parameterJet: jet,
      stationJet,
      stationJetStatus,
      location: pole
        ? "pole"
        : change === null
          ? "parameter-endpoint"
          : station < lo || station > hi
            ? "extension"
            : station === lo || station === hi
              ? "endpoint"
              : "interior",
    },
  };
}
