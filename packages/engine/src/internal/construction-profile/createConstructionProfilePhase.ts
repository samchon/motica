import type {
  IAutoMovieConstructionProfile,
  IAutoMovieConstructionProfilePhase,
  IAutoMovieConstructionProfilePiece,
  IAutoMovieConstructionProfileSource,
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionFrame,
  IAutoMoviePreparedConstructionProfile,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { CreateConstructionProfilePhaseChart } from "./CreateConstructionProfilePhaseChart";

export function createConstructionProfilePhase(
  source: IAutoMovieConstructionProfileSource,
  definition: IAutoMovieConstructionProfile,
): IAutoMoviePreparedConstructionProfile.IPrepared["phase"] {
  const charts: Map<string, CreateConstructionProfilePhaseChart> = new Map();
  for (const loop of definition.loops)
    for (const piece of loop.pieces)
      charts.set(piece.id, {
        domain: { start: 1000 * loop.domain.start, end: 1000 * loop.domain.end },
        piece,
        curve: source.curves.get(piece.source),
      });
  return (
    piece: string,
    station: number,
    coordinate: number,
  ): IAutoMovieResult<IAutoMovieConstructionProfilePhase.IReading, IAutoMovieGeometryError, null> => {
    const chart: CreateConstructionProfilePhaseChart | undefined = charts.get(
      piece,
    );
    if (
      chart === undefined ||
      station < chart.domain.start ||
      station > chart.domain.end ||
      coordinate < 0 ||
      coordinate > 1
    )
      return refuseGeometry(
        "surface",
        "Original phase query is outside its actual piece chart.",
        { path: `pieces.${piece}.phase`, value: { station, coordinate } },
      );
    const original: IAutoMovieConstructionProfilePiece = chart.piece;
    const curve: IAutoMovieConstructionProfileSource.ICurve | undefined = chart.curve;
    if (curve === undefined)
      return refuseGeometry("surface", "Original profile phase has no source curve.", {
        path: `curves.${original.source}`,
        value: original.source,
      });
    const factor: number =
      original.direction * (original.clock.end - original.clock.start);
    const clock: number =
      (original.direction === 1 ? original.clock.start : original.clock.end) +
      factor * coordinate;
    const query: IAutoMovieResult<IAutoMovieConstructionProfileSource.IPhase, IAutoMovieGeometryError, null> =
      curve.phase === undefined
        ? curve.jet(station, clock)
        : curve.phase(station, clock);
    if (!query.success) return query;
    const local: IAutoMovieConstructionProfileSource.IPhase = query.value;
    const frame: IAutoMovieLoftSectionFrame = source.plane.axis.at(station);

    /**
     * Carry a scaled section-plane vector into the world.
     *
     * At a fixed station only the local curve differentiates in phase, so
     * derivatives map through the frame alone.
     */
    function world(
      value: IAutoMovieConstructionProfileSource.ILocalVector,
      scale: number,
    ): IAutoMovieVector3 {
      return {
        x: scale * (frame.u[0] * value.u + frame.v[0] * value.v),
        y: scale * (frame.u[1] * value.u + frame.v[1] * value.v),
        z: scale * (frame.u[2] * value.u + frame.v[2] * value.v),
      };
    }
    const p: IAutoMovieVector3 = world(local.p, 1);
    p.x += frame.origin[0];
    p.y += frame.origin[1];
    p.z += frame.origin[2];
    const result: IAutoMovieConstructionProfilePhase.IReading = {
      p,
      t: world(local.t, factor),
      tt: local.tt === null ? null : world(local.tt, factor * factor),
    };

    // Detects overflow of this code's own world placement, not an invalid
    // input.
    if (
      Object.values(result.p).some(AutoMovieEngineMath.overflowsBinary64) ||
      Object.values(result.t).some(AutoMovieEngineMath.overflowsBinary64) ||
      (result.tt !== null &&
        Object.values(result.tt).some(AutoMovieEngineMath.overflowsBinary64))
    )
      return refuseGeometry(
        "surface",
        "Original phase query has an unrepresentable world result.",
        { path: `pieces.${piece}.phase`, value: { station, coordinate } },
      );
    return { success: true, value: result };
  };
}
