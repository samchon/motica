import type {
  IAutoMovieConstructionPortLoop,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { constructionPortAddress } from "./constructionPortAddress";

export function constructionPortRadialRange(
  loop: IAutoMovieConstructionPortLoop,
  clock: number,
  station: readonly [number, number],
  phase: readonly [number, number],
  originalShare: number,
): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
  const y0: number = loop.centre.station * 1000;
  const p0: number = loop.centre.phase;
  const a: number = loop.semi.stationMetres * 1000;
  const b: number = loop.semi.phaseRadians;
  if (
    a <= 0 ||
    b <= 0 ||
    originalShare <= 0 ||
    !(loop.sense === 1 || loop.sense === -1)
  )
    return refuseGeometry(
      "construction",
      "Port radial range needs a clock, centre, positive axes/share and signed phase sense.",
      { path: "$input.loop", value: loop },
    );
  if (
    station[0] >= station[1] ||
    phase[0] >= phase[1]
  )
    return refuseGeometry(
      "construction",
      "Port radial range needs increasing closed source and phase bounds.",
      { path: "$input", value: { station, phase } },
    );

  /*
   * Certify the actual composed Float64 address without reading or moving a
   * source.
   */
  function admit(share: number, role: string): IAutoMovieResult<null, IAutoMovieGeometryError, null> {
    const [s, t]: [number, number] = constructionPortAddress(
      loop,
      clock,
      share,
    );
    if (
      s < station[0] || s > station[1] || t < phase[0] || t > phase[1]
    )
      return refuseGeometry(
        "construction",
        "Port radial range " + role + " fails literal source/phase admission.",
        { path: "$input.originalShare", value: share },
      );
    return { success: true, value: null };
  }
  const original = admit(originalShare, "original control");
  if (!original.success) return original;

  /*
   * Bound one original multiply-multiply-add coordinate. The amplitude is
   * positive; a zero final direction has no upper limit. Negative sense in
   * phase is an exact sign change, not a regrouping of the address evaluator.
   */
  function bound(
    centre: number,
    amplitude: number,
    direction: number,
    interval: readonly [number, number],
    owner: string,
  ): IAutoMovieResult<number | null, IAutoMovieGeometryError, null> {
    if (direction === 0) return { success: true, value: null };
    let step: string = "boundary subtraction";
    try {
      const distance: number = AutoMovieEngineMath.adjacentFloat64(
        (direction > 0 ? interval[1] : interval[0]) - centre,
        direction < 0,
      );
      step = "direction division";
      const inner: number = AutoMovieEngineMath.adjacentFloat64(
        distance / direction,
        false,
      );
      step = "amplitude division";
      return { success: true, value: AutoMovieEngineMath.adjacentFloat64(inner / amplitude, false) };
    } catch (error: unknown) {
      return refuseGeometry(
        "construction",
        "Port radial range " +
          owner +
          " " +
          step +
          " is unavailable: " +
          (error instanceof Error ? error.message : String(error)),
        { path: "$input." + owner, value: interval },
      );
    }
  }

  const stationBound = bound(
    y0,
    a,
    Math.cos(clock),
    station,
    "station",
  );
  if (!stationBound.success) return stationBound;
  const phaseBound = bound(
    p0,
    b,
    loop.sense * Math.sin(clock),
    phase,
    "phase",
  );
  if (!phaseBound.success) return phaseBound;
  const stationLimit = stationBound.value;
  const phaseLimit = phaseBound.value;
  const maximum: number | null =
    stationLimit === null
      ? phaseLimit
      : phaseLimit === null
        ? stationLimit
        : Math.min(stationLimit, phaseLimit);
  if (maximum === null || maximum <= originalShare)
    return refuseGeometry(
      "construction",
      "Port radial range has no representable positive outer endpoint beyond its original control.",
      { path: "$input.originalShare", value: originalShare },
    );
  const candidate = admit(maximum, "candidate endpoint");
  return candidate.success ? { ...candidate, value: maximum } : candidate;
}
