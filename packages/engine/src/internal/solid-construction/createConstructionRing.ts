import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieConstructionRing,
  IAutoMovieSolidBody,
  IAutoMovieSolidCycle,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidMeshWrite } from "../../geometry/AutoMovieEngineSolidMeshWrite";

export function createConstructionRing(
  body: IAutoMovieSolidBody.IBody,
  r: IAutoMovieConstructionRing.IRing,
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  const host: IAutoMovieSolidSurface = body.faces[r.host]!.surface;
  function phase(k: number): number {
    return (2 * Math.PI * k) / r.count;
  }
  const samples: IAutoMovieSolidSurface.IJet[] = [];
  for (let k: number = 0; k < r.count; ++k) {
    const sampled = host.jet(r.hostStation, phase(k));
    if (!sampled.success) return sampled;
    samples.push(sampled.value);
  }
  const owner: number = AutoMovieEngineSolidMeshWrite.owner(body.mesh, host);
  const vertices: number[] = samples.map(
    (jet: IAutoMovieSolidSurface.IJet, k: number): number =>
      AutoMovieEngineSolidMeshWrite.vertex(
        body.mesh,
        jet.p,
        owner,
        r.hostStation,
        phase(k),
      ),
  );
  body.faces[r.host]!.cycles.push({
    kind: r.hostKind,
    vertices,
    chart: vertices.map((_: number, k: number): [number, number] => [
      r.hostStation,
      phase(k),
    ]),
    neighbours: vertices.map(
      (_: number, k: number): IAutoMovieSolidCycle.INeighbour => ({
        face: r.part,
        from: [r.partStation, r.sign * phase(k)],
        to: [r.partStation, r.sign * phase(k + 1)],
      }),
    ),
  });
  // The part's cycle in increasing part phase: part phase j is host vertex j, or host vertex -j.
  const order: number[] = Array.from(
    { length: r.count },
    (_: unknown, j: number): number =>
      r.sign === 1 ? j : (r.count - j) % r.count,
  );
  body.faces[r.part]!.cycles.push({
    kind: r.partKind,
    vertices: order.map((k: number): number => vertices[k]!),
    chart: order.map((_: number, j: number): [number, number] => [
      r.partStation,
      phase(j),
    ]),
    neighbours: order.map(
      (_: number, j: number): IAutoMovieSolidCycle.INeighbour => ({
        face: r.host,
        from: [r.hostStation, r.sign * phase(j)],
        to: [r.hostStation, r.sign * phase(j + 1)],
      }),
    ),
  });
  return { success: true, value: null };
}
