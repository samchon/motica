import type {
  IAutoMovieCreateMeshDepthSampler,
  IAutoMovieMesh,
} from "@automovie/interface";

import { overflowsBinary64 } from "../binary64/overflowsBinary64";
import { triangleIndicesOf } from "../mesh-topology/triangleIndicesOf";
import type { IProjectedTriangle } from "./IProjectedTriangle";

export function createMeshDepthSampler(
  mesh: IAutoMovieMesh,
  axis: "x" | "y" | "z",
): IAutoMovieCreateMeshDepthSampler.Sample {
  const axes: readonly number[] = {
    x: [1, 2, 0],
    y: [2, 0, 1],
    z: [0, 1, 2],
  }[
    axis
  ];
  const indices: number[] = triangleIndicesOf(mesh, "Depth sampling");
  const triangles: IProjectedTriangle[] = [];
  let minU: number = Infinity;
  let minV: number = Infinity;
  let maxU: number = -Infinity;
  let maxV: number = -Infinity;
  // Plain loops: a callback reading `mesh` would keep the caller's mesh alive
  // in the returned sampler's closure context.
  for (let i: number = 0; i < indices.length; i += 3) {
    const a: number[] = [];
    const b: number[] = [];
    const c: number[] = [];
    for (const component of axes) {
      a.push(mesh.positions[3 * indices[i]! + component]!);
      b.push(mesh.positions[3 * indices[i + 1]! + component]!);
      c.push(mesh.positions[3 * indices[i + 2]! + component]!);
    }
    // Differences and products of finite corners can overflow binary64.
    const edges: IProjectedTriangle["edges"] = [
      b[0]! - a[0]!,
      c[1]! - a[1]!,
      b[1]! - a[1]!,
      c[0]! - a[0]!,
    ];
    const first: number = edges[0]! * edges[1]!;
    const second: number = edges[2]! * edges[3]!;
    const area: number = first - second;
    // Detects overflow of this code's own projected area, not an invalid
    // input, at each operation before infinities can meet.
    if (
      edges.some(overflowsBinary64) ||
      overflowsBinary64(first) ||
      overflowsBinary64(second) ||
      overflowsBinary64(area)
    )
      throw new Error("Projected triangle arithmetic must remain finite.");
    if (area === 0) continue;
    triangles.push({ a, b, c, edges, area });
    minU = Math.min(minU, a[0]!, b[0]!, c[0]!);
    maxU = Math.max(maxU, a[0]!, b[0]!, c[0]!);
    minV = Math.min(minV, a[1]!, b[1]!, c[1]!);
    maxV = Math.max(maxV, a[1]!, b[1]!, c[1]!);
  }
  // Detects overflow of this code's own extent differences, not an invalid
  // input.
  const spanU: number = maxU - minU;
  const spanV: number = maxV - minV;
  if (triangles.length !== 0 && (spanU === Infinity || spanV === Infinity))
    throw new Error("Projected mesh extent must remain finite.");
  const resolution: number = 32;
  function cellU(u: number): number {
    return Math.min(
      resolution - 1,
      Math.floor(resolution * ((u - minU) / spanU)),
    );
  }
  function cellV(v: number): number {
    return Math.min(
      resolution - 1,
      Math.floor(resolution * ((v - minV) / spanV)),
    );
  }
  const bins: (IProjectedTriangle[] | undefined)[] = new Array<
    IProjectedTriangle[] | undefined
  >(resolution * resolution);
  for (const triangle of triangles) {
    const { a, b, c } = triangle;
    const firstU: number = cellU(Math.min(a[0]!, b[0]!, c[0]!));
    const lastU: number = cellU(Math.max(a[0]!, b[0]!, c[0]!));
    const firstV: number = cellV(Math.min(a[1]!, b[1]!, c[1]!));
    const lastV: number = cellV(Math.max(a[1]!, b[1]!, c[1]!));
    for (let u: number = firstU; u <= lastU; u++)
      for (let v: number = firstV; v <= lastV; v++)
        (bins[u * resolution + v] ??= []).push(triangle);
  }
  return (
    u: number,
    v: number,
  ): IAutoMovieCreateMeshDepthSampler.IDepthRange | null => {
    if (u < minU || u > maxU || v < minV || v > maxV) return null;
    let minimum: number = Infinity;
    let maximum: number = -Infinity;
    const bin: IProjectedTriangle[] | undefined =
      bins[cellU(u) * resolution + cellV(v)];
    if (bin === undefined) return null;
    for (const { a, b, c, edges, area } of bin) {
      // Coordinate differences stay inside the finite projected extent.
      const du: number = u - a[0]!;
      const dv: number = v - a[1]!;
      const products: readonly number[] = [
        du * edges[1],
        dv * edges[3],
        edges[0] * dv,
        edges[2] * du,
      ];
      // Detects overflow of this code's own barycentric products, not an
      // invalid input, before opposite infinities can meet.
      if (products.some(overflowsBinary64))
        throw new Error("Projected depth interpolation must remain finite.");
      const beta: number = (products[0]! - products[1]!) / area;
      const gamma: number = (products[2]! - products[3]!) / area;
      // Detects overflow of this code's own barycentric weights, not an
      // invalid input.
      if (
        overflowsBinary64(beta) ||
        overflowsBinary64(gamma)
      )
        throw new Error("Projected depth interpolation must remain finite.");
      const sum: number = beta + gamma;
      if (beta < -1e-10 || gamma < -1e-10 || sum > 1 + 1e-10) continue;
      const terms: readonly number[] = [
        a[2]! * (1 - beta - gamma),
        b[2]! * beta,
        c[2]! * gamma,
      ];
      const depth: number = terms[0]! + terms[1]! + terms[2]!;
      // Detects overflow of this code's own interpolation, not an invalid
      // input, including a term that overflowed before the sum.
      if (
        terms.some(overflowsBinary64) ||
        overflowsBinary64(depth)
      )
        throw new Error("Interpolated surface depth must remain finite.");
      minimum = Math.min(minimum, depth);
      maximum = Math.max(maximum, depth);
    }
    return minimum === Infinity ? null : { minimum, maximum };
  };
}
