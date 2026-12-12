import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieConstructionJoin,
  IAutoMovieConstructionPort,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { periodicConstructionPortField } from "../construction-port/periodicConstructionPortField";
import { CONSTRUCTION_CONTACT_PORT_TURN } from "./CONSTRUCTION_CONTACT_PORT_TURN";
import type { ConstructionContactPortPoint } from "./ConstructionContactPortPoint";
import type { ConstructionContactPortVec2 } from "./ConstructionContactPortVec2";
import { constructionContactPortChartPole } from "./constructionContactPortChartPole";
import { constructionContactPortChildRail } from "./constructionContactPortChildRail";
import { radialDistance } from "./radialDistance";

/** Derive ordinary port controls from a refused merge's retained contact. */
export function constructionContactPort(
  node: IAutoMovieConstructionJoin,
  curve: IAutoMovieSolidIntersection.ICurve,
  host: IAutoMovieSolidSurface,
  face: number,
  first: number,
  clearance: number,
): IAutoMovieResult<IAutoMovieConstructionPort | null, IAutoMovieGeometryError, null> {
  const points: readonly ConstructionContactPortPoint[] = curve.points;
  if (
    curve.winding !== 0 ||
    Math.abs(curve.partWinding) !== 1 ||
    points.some((p: ConstructionContactPortPoint): boolean => p.face !== face) ||
    !points.some((p: ConstructionContactPortPoint): boolean => p.rate[1] * curve.partWinding < 0)
  )
    return { success: true, value: null };

  // A median local metric puts the station and phase radii on comparable
  // scales. The chart and its trims still use the original station and phase.
  const speeds: number[] = [];
  for (const p of points) {
    const sampled = host.jet(p.y, p.theta);
    if (!sampled.success) return sampled;
    const jet = sampled.value;
    const along: number = Math.hypot(...jet.u);
    speeds.push(along === 0 ? Infinity : Math.hypot(...jet.v) / along);
  }
  speeds.sort((a: number, b: number): number => a - b);
  const metric: number = speeds[Math.floor(speeds.length / 2)]!;
  // A vanishing station rate leaves the median metric unbounded.
  if (metric === 0 || metric === Infinity) return { success: true, value: null };
  const chart: ConstructionContactPortVec2[] = points.map(
    (p: ConstructionContactPortPoint): ConstructionContactPortVec2 => [
      p.y,
      metric * p.theta,
    ],
  );
  const pole: ConstructionContactPortVec2 | null = constructionContactPortChartPole(
    chart,
  );
  if (pole === null) return { success: true, value: null };
  const outline: ConstructionContactPortVec2[] = chart.map(
    ([x, y]): ConstructionContactPortVec2 => [x - pole[0], y - pole[1]],
  );
  const radius: number[] = outline.map(
    (_p: ConstructionContactPortVec2, j: number): number => {
      const clock: number = (CONSTRUCTION_CONTACT_PORT_TURN * j) / outline.length;
      return radialDistance(outline, [Math.cos(clock), Math.sin(clock)]);
    },
  );
  if (radius.some((value: number): boolean => value <= 0))
    return { success: true, value: null };
  const shape: number[] = radius.map(
    (value: number): number => value + clearance,
  );
  const boundary = periodicConstructionPortField(shape);
  if (
    outline.some(
      ([x, y]): boolean =>
        boundary.at(Math.atan2(y, x))[0] <= Math.hypot(x, y),
    ) ||
    boundary.bounds[1] >= Math.PI * metric
  )
    return { success: true, value: null };

  const rail: number[] | null = constructionContactPortChildRail(
    points,
    first,
    clearance,
  );
  if (rail === null) return { success: true, value: null };
  return { success: true, value: {
    type: "port",
    name: node.name,
    band: node.name,
    host: node.host,
    hostFace: node.seed.hostFace,
    part: node.part,
    partFace: node.seed.partFace,
    partEnd: "bottom",
    loop: {
      centre: { station: pole[0] / 1000, phase: pole[1] / metric },
      semi: { stationMetres: 0.001, phaseRadians: 1 / metric },
      sense: 1,
      shape,
    },
    rail: rail[0]! / 1000,
    rails: rail.map((value: number): number => value / 1000),
    count: outline.length,
    rows: node.rows,
    correspondence: "length",
    ribbons: "column",
  } };
}
