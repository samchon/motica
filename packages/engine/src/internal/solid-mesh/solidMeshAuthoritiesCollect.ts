import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMesh,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieGeometryError,
} from "@automovie/interface";

export function solidMeshAuthoritiesCollect(
  mesh: IAutoMovieSolidMesh.IMesh,
  loops: readonly IAutoMovieSolidMesh.ILoop[],
  chart: Map<number, Readonly<AutoMovieVector2Tuple>>,
  period: number | undefined,
): IAutoMovieResult<IAutoMovieSolidMeshConstraints.ISegment[], IAutoMovieGeometryError, null> {
  const result: IAutoMovieSolidMeshConstraints.ISegment[] = [];
  for (const loop of loops) {
    if (
      loop.vertices.length !== loop.chart.length ||
      loop.vertices.length < 2 ||
      ((loop.kind === "hole" || loop.kind === "island") &&
        loop.vertices.length < 3) ||
      ((loop.kind === "start" || loop.kind === "end") && period === undefined)
    )
      return refuseGeometry("mesh", "face trim needs matching nondegenerate indices/charts and a periodic winding kind");
    for (let k: number = 0; k < loop.vertices.length; k++) {
      const id: number = loop.vertices[k]!;
      const point: Readonly<AutoMovieVector2Tuple> = loop.chart[k]!;
      if (id < 0 || 3 * id + 2 >= mesh.positions.length)
        return refuseGeometry("mesh", "face trim has an unavailable authoritative vertex");
      const known: Readonly<AutoMovieVector2Tuple> | undefined =
        chart.get(id);
      if (known === undefined) chart.set(id, [point[0], point[1]]);
      else {
        const turn: number =
          period === undefined ? 0 : Math.round((point[1] - known[1]) / period);
        const rebuilt: number = known[1] + turn * (period ?? 0);
        if (known[0] !== point[0] || point[1] !== rebuilt)
          return refuseGeometry("mesh", "one authoritative vertex has inconsistent face charts; phase lifts must reproduce the original authority exactly");
      }
    }
    let winding: number = 0;
    for (let k: number = 0; k < loop.vertices.length; k++) {
      const next: number = (k + 1) % loop.vertices.length;
      const a: Readonly<AutoMovieVector2Tuple> = loop.chart[k]!;
      const raw: Readonly<AutoMovieVector2Tuple> = loop.chart[next]!;
      const closing: boolean =
        next === 0 && (loop.kind === "start" || loop.kind === "end");
      if (
        period !== undefined &&
        !closing &&
        Math.abs(raw[1] - a[1]) > period / 2
      )
        return refuseGeometry("mesh", "face trim primitive exceeds the local half-period family");
      const target: number = closing
        ? raw[1] + Math.round((a[1] - raw[1]) / period!) * period!
        : raw[1];
      const liftA: number =
        period === undefined
          ? 0
          : Math.round((a[1] - chart.get(loop.vertices[k]!)![1]) / period);
      const liftB: number =
        period === undefined
          ? 0
          : Math.round((target - chart.get(loop.vertices[next]!)![1]) / period);
      const turn: number = liftB - liftA;
      winding += turn;
      result.push({ a: loop.vertices[k]!, b: loop.vertices[next]!, turn });
    }
    if (
      (loop.kind === "start" || loop.kind === "end") &&
      Math.abs(winding) !== 1
    )
      return refuseGeometry("mesh", "face winding trim must make exactly one period turn");
  }
  return { success: true, value: result };
}
