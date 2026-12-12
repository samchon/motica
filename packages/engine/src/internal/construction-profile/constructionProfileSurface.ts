import type {
  AutoMovieVector2Tuple,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionProfile,
  IAutoMovieConstructionProfileLoop,
  IAutoMovieConstructionProfilePiece,
  IAutoMovieConstructionProfileSource,
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionFrame,
  IAutoMovieLoftSectionJet,
  IAutoMovieLoftWorldJetWorld,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { loftWorldJet } from "../view-loft-inputs/loftWorldJet";
import { constructionProfileSurfaceFrameRow } from "./constructionProfileSurfaceFrameRow";
import { constructionProfileSurfaceScale } from "./constructionProfileSurfaceScale";
import { periodConstructionProfileTopology } from "./periodConstructionProfileTopology";

export function constructionProfileSurface(
  source: IAutoMovieConstructionProfileSource,
  family: string,
  loop: IAutoMovieConstructionProfileLoop,
  piece: IAutoMovieConstructionProfilePiece,
  curve: IAutoMovieConstructionProfileSource.ICurve,
  originalDomain?: IAutoMovieConstructionProfile.IInterval,
): IAutoMovieResult<IAutoMovieSolidSurface, IAutoMovieGeometryError, null> {
  const domain: AutoMovieVector2Tuple =
    originalDomain === undefined
      ? [1000 * loop.domain.start, 1000 * loop.domain.end]
      : [originalDomain.start, originalDomain.end];
  const period: number | undefined =
    originalDomain === undefined
      ? periodConstructionProfileTopology(loop, piece, curve)
      : curve.period === undefined
        ? undefined
        : curve.period / (piece.clock.end - piece.clock.start);
  // The upper bound detects overflow of this code's own period quotient, not
  // an invalid input.
  if (period !== undefined && (period <= 0 || period === Infinity))
    return refuseGeometry(
      "construction",
      "Original profile period is not representable in this piece clock.",
      { path: `pieces.${piece.id}.clock`, value: piece.clock },
    );
  const factor: number = piece.direction * (piece.clock.end - piece.clock.start);
  function clock(station: number, phase: number): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
    const value: number =
      (piece.direction === 1 ? piece.clock.start : piece.clock.end) + factor * phase;
    const outside: boolean =
      originalDomain === undefined
        ? period === undefined && (phase < 0 || phase > 1)
        : curve.period === undefined &&
          (value < curve.clock.start || value > curve.clock.end);
    if (station < domain[0] || station > domain[1] || outside)
      return refuseGeometry(
        "surface",
        `Original piece ${piece.id} query is outside its actual chart.`,
        { path: `pieces.${piece.id}.chart`, value: { station, phase } },
      );
    return { success: true, value };
  }
  const surface: IAutoMovieSolidSurface = {
    name: `${family}/${piece.id}`,
    domain,
    period,
    orientation: loop.surfaceOrientation ?? 1,
    point: (station: number, phase: number): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> => {
      const original = clock(station, phase);
      if (!original.success) return original;
      const read = curve.point(station, original.value);
      if (!read.success) return read;
      const local: IAutoMovieConstructionProfileSource.ILocalVector = read.value;
      const frame: IAutoMovieLoftSectionFrame = source.plane.axis.at(station);
      const point: AutoMovieVector3Tuple = [
        frame.origin[0] + local.u * frame.u[0] + local.v * frame.v[0],
        frame.origin[1] + local.u * frame.u[1] + local.v * frame.v[1],
        frame.origin[2] + local.u * frame.u[2] + local.v * frame.v[2],
      ];
      // Detects overflow of this code's own placement, not an invalid input.
      if (point.some(AutoMovieEngineMath.overflowsBinary64))
        return refuseGeometry(
          "surface",
          `Original piece ${piece.id} point is not representable in world millimetres.`,
          { path: `pieces.${piece.id}.point`, value: { station, phase } },
        );
      return { success: true, value: point };
    },
    jet: (station: number, phase: number): IAutoMovieResult<IAutoMovieSolidSurface.IJet, IAutoMovieGeometryError, null> => {
      const original = clock(station, phase);
      if (!original.success) return original;
      const read = curve.jet(station, original.value);
      if (!read.success) return read;
      const local: IAutoMovieConstructionProfileSource.IJet = read.value;
      const frame: ReturnType<NonNullable<typeof source.plane.axis.jet>> =
        source.plane.axis.jet?.(station) ?? null;
      if (frame === null)
        return refuseGeometry(
          "surface",
          "Original profile requires actual complete plane2.",
          { path: `planes.${source.plane.id}.jet`, value: station },
        );
      const rows: number[][] = [
        frame.value,
        frame.first,
        frame.second,
      ].map(constructionProfileSurfaceFrameRow);
      const scaled: IAutoMovieLoftSectionJet = {
        p: [local.p.u, local.p.v],
        s: [local.s.u, local.s.v],
        t: constructionProfileSurfaceScale(local.t, factor),
        ss: [local.ss.u, local.ss.v],
        st: constructionProfileSurfaceScale(local.st, factor),
        tt: constructionProfileSurfaceScale(local.tt, factor * factor),
      };
      const world: IAutoMovieLoftWorldJetWorld = loftWorldJet(scaled, rows);
      const normal: number[] = [
        world.s[1] * world.t[2] - world.s[2] * world.t[1],
        world.s[2] * world.t[0] - world.s[0] * world.t[2],
        world.s[0] * world.t[1] - world.s[1] * world.t[0],
      ];
      const size: number = Math.hypot(...normal);
      if (size === 0)
        return refuseGeometry(
          "surface",
          `Original piece ${piece.id} has no regular world chart at this query.`,
          { path: `pieces.${piece.id}.jet`, value: { station, phase } },
        );
      return {
        success: true,
        value: {
          p: world.p,
          u: world.s,
          v: world.t,
          uu: world.ss,
          uv: world.st,
          vv: world.tt,
        },
      };
    },
  };
  return { success: true, value: surface };
}
