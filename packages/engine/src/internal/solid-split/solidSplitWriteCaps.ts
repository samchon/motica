import type {
  IAutoMovieGeometryError,
  IAutoMoviePlanarPoint,
  IAutoMovieRegionTriangulation,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { pointInPlanarRing } from "../planar-intersection/pointInPlanarRing";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { AutoMovieEnginePlanarArea } from "../../geometry/AutoMovieEnginePlanarArea";
import { triangulateRegion } from "../planar-region/triangulateRegion";
import { MOTION_KEY_ZERO } from "../exact-polynomials/motionKeyFraction";
import type { ISolidSplitBoundaryEdge } from "./ISolidSplitBoundaryEdge";
import type { ISolidSplitContour } from "./ISolidSplitContour";
import type { ISolidSplitMeshWriter } from "./ISolidSplitMeshWriter";
import type { ISolidSplitVertex } from "./ISolidSplitVertex";
import { solidSplitPrepareProjection } from "./solidSplitPrepareProjection";

/** Two orientations of a prepared cap and their shared triangulation. */
interface ICap {
  front: ISolidSplitVertex[];
  back: ISolidSplitVertex[];
  triangles: readonly number[];
}

function capPlan(
  outer: readonly IAutoMoviePlanarPoint[],
  holes: readonly (readonly IAutoMoviePlanarPoint[])[],
): IAutoMovieResult<IAutoMovieRegionTriangulation, IAutoMovieGeometryError, null> {
  const plan = triangulateRegion(outer, holes, "solid split cap");
  if (plan.success) return plan;
  return {
    ...plan,
    errors: plan.errors.map((finding) => ({
      ...finding,
      path: finding.path.replace("$input", "$output.cap"),
    })),
  };
}

/** Walk directed rims, group holes and share one cap plan across the outputs. */
export function solidSplitWriteCaps(
  boundary: ReadonlyMap<string, ISolidSplitBoundaryEdge>,
  normal: IAutoMovieVector3,
  origin: IAutoMovieVector3,
  negative: ISolidSplitMeshWriter,
  positive: ISolidSplitMeshWriter,
): IAutoMovieResult<null, IAutoMovieGeometryError, null> {
  const project: (point: IAutoMovieVector3) => IAutoMoviePlanarPoint =
    solidSplitPrepareProjection(normal, origin);
  const white: IAutoMovieVector3 | undefined =
    negative.mesh.colors === undefined ? undefined : { x: 1, y: 1, z: 1 };
  const relief: number | undefined =
    negative.mesh.reliefWeights === undefined ? undefined : 1;
  const capNormal: IAutoMovieVector3 | null =
    negative.mesh.normals === null ? null : normal;
  const seen: Set<string> = new Set();
  const contours: ISolidSplitContour[] = [];
  for (const start of boundary.keys()) {
    if (seen.has(start)) continue;
    const vertices: ISolidSplitVertex[] = [];
    let current: string = start;
    do {
      const edge: ISolidSplitBoundaryEdge | undefined = boundary.get(current);
      if (edge === undefined || seen.has(current))
        return refuseGeometry("mesh", "A solid split section does not form disjoint closed rims.", {
          path: "$output.rim",
          value: current,
        });
      vertices.push(edge.from);
      seen.add(current);
      current = edge.end;
    } while (current !== start);
    const points: IAutoMoviePlanarPoint[] = vertices.map(
      ({ point }: ISolidSplitVertex): IAutoMoviePlanarPoint => project(point),
    );
    contours.push({
      vertices,
      points,
      area: AutoMovieEnginePlanarArea.measure(points),
      parent: undefined,
    });
  }
  for (const contour of contours) {
    for (const candidate of contours)
      if (
        Math.abs(candidate.area) > Math.abs(contour.area) &&
        (contour.parent === undefined ||
          Math.abs(candidate.area) < Math.abs(contour.parent.area)) &&
        pointInPlanarRing(
          contour.points[0]!,
          candidate.points,
        )
      )
        contour.parent = candidate;
    const outer: boolean = contour.parent === undefined || contour.parent.area < 0;
    if (contour.area === 0 || (contour.area > 0) !== outer)
      return refuseGeometry("mesh", "A solid split section has inconsistent rim winding.", {
        path: "$output.rim",
        value: contour.area,
      });
  }
  const reverse: IAutoMovieVector3 | null =
    capNormal === null ? null : { x: -normal.x, y: -normal.y, z: -normal.z };
  const caps: ICap[] = [];
  for (const outer of contours) {
    if (outer.area < 0) continue;
    const holes: ISolidSplitContour[] = contours.filter(
      (candidate: ISolidSplitContour): boolean => candidate.parent === outer,
    );
    const loops = holes.map((hole: ISolidSplitContour): readonly IAutoMoviePlanarPoint[] => hole.points);
    const prepared = capPlan(outer.points, loops);
    if (!prepared.success) return prepared;
    const plan = prepared.value;
    const source: ISolidSplitVertex[] = [
      ...outer.vertices,
      ...holes.flatMap((hole: ISolidSplitContour): readonly ISolidSplitVertex[] => hole.vertices),
    ];
    const front: ISolidSplitVertex[] = plan.sourceIndices.map(
      (index: number, ordinal: number): ISolidSplitVertex => ({
        point: source[index]!.point,
        normal: capNormal,
        uv: negative.mesh.uvs === null ? null : plan.points[ordinal]!,
        ...(white === undefined ? {} : { color: white }),
        ...(relief === undefined ? {} : { relief }),
        distance: MOTION_KEY_ZERO,
      }),
    );
    const back: ISolidSplitVertex[] = front.map(
      (v: ISolidSplitVertex): ISolidSplitVertex => ({
        ...v,
        normal: reverse,
      }),
    );
    caps.push({ front, back, triangles: plan.triangles });
  }
  for (const { front, back, triangles } of caps)
    for (let i: number = 0; i < triangles.length; i += 3) {
      const a: number = triangles[i]!;
      const b: number = triangles[i + 1]!;
      const c: number = triangles[i + 2]!;
      negative.triangle(front[a]!, front[b]!, front[c]!);
      positive.triangle(back[a]!, back[c]!, back[b]!);
    }
  return { success: true, value: null };
}
