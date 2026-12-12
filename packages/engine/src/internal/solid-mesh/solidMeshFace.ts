import type {
  AutoMovieVector2Tuple,
  AutoMovieVector3Tuple,
  IAutoMovieResult,
  IAutoMovieGridSolidMeshGrid,
  IAutoMovieOpenSolidMeshResult,
  IAutoMovieSolidMesh,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieSolidMeshPlan,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { gridSolidMesh } from "../solid-chart-mesh/gridSolidMesh";
import { openSolidMesh } from "../solid-chart-mesh/openSolidMesh";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { solidMeshIncidence } from "./solidMeshIncidence";
import { solidMeshMembership } from "./solidMeshMembership";
import { solidMeshPlanTriangulate } from "./solidMeshPlanTriangulate";
import { solidMeshWriteEmit } from "./solidMeshWriteEmit";
import { solidMeshWriteOwner } from "./solidMeshWriteOwner";
import { solidMeshWriteVertex } from "./solidMeshWriteVertex";

export function solidMeshFace(
  mesh: IAutoMovieSolidMesh.IMesh,
  input: IAutoMovieSolidMesh.IFace,
): IAutoMovieResult<IAutoMovieSolidMesh.IOpen[], IAutoMovieGeometryError | IAutoMovieSolidMeshPlan.IError, IAutoMovieSolidMesh.IOpen[] | null> {
  const path: string = `surfaces.${input.surface.name}`;
  const grid: IAutoMovieResult<IAutoMovieGridSolidMeshGrid | null, IAutoMovieGeometryError, null> =
    gridSolidMesh(mesh, input);
  if (!grid.success) return grid;
  if (grid.value === null) return { success: true, value: [] };
  // Bound after the empty-face return, so the hoisted readers below see a
  // present grid.
  const prepared: IAutoMovieGridSolidMeshGrid = grid.value;
  const constraints: IAutoMovieSolidMeshConstraints.ISegment[] = [
    ...prepared.trim,
    ...prepared.domain,
    ...prepared.boundary,
  ];
  const active: Map<number, Readonly<AutoMovieVector2Tuple>> = new Map();
  for (const edge of constraints) {
    active.set(edge.a, prepared.chart.get(edge.a)!);
    active.set(edge.b, prepared.chart.get(edge.b)!);
  }
  for (const id of prepared.interior) active.set(id, prepared.chart.get(id)!);
  const { occupied, directed }: IAutoMovieSolidMesh.ILedger = solidMeshIncidence(
    mesh,
  );
  const fresh: Set<string> = new Set();

  const planned: IAutoMovieSolidMeshPlan.IResult =
    solidMeshPlanTriangulate(
      active,
      constraints,
      (u: number, v: number): boolean => prepared.residual(u, v),
      input.surface.period,
      true,
      occupied,
      prepared.metric,
      prepared.local,
    );
  // A triangle that left the kept partition names the probe the predicate
  // refused, so the refusal reports the source membership there.
  if (!planned.success)
    return {
      ...planned,
      errors: planned.errors.map((error: IAutoMovieSolidMeshPlan.IError): IAutoMovieSolidMeshPlan.IError => {
        if (error.type !== "partition") return error;
        const membership: IAutoMovieSolidMesh.IMembership =
          solidMeshMembership(input, prepared.source, error.probe.u, error.probe.v);
        return { ...error, membership, reason: `${error.reason}; membership ${JSON.stringify(membership)}` };
      }),
    };
  const plan: IAutoMovieSolidMeshPlan.IPlan = planned.value;
  const triangles: IAutoMovieSolidMeshPlan.ITriangle[] = [
    ...prepared.full,
    ...plan.triangles,
  ];
  const projected: Map<string, number> = new Map();
  const period: number | undefined = input.surface.period;
  for (const triangle of triangles) {
    if (period !== undefined) {
      const phases: number[] = triangle.vertices.map(
        (id: number, k: number): number =>
          prepared.chart.get(id)![1] + triangle.lifts[k]! * period,
      );
      if (Math.max(...phases) - Math.min(...phases) >= period / 2)
        return refuseGeometry(
          "mesh",
          "indexed triangle has no unique sub-half-period cover",
          { path, value: triangle },
        );
    }
    for (let k: number = 0; k < 3; k++) {
      const next: number = (k + 1) % 3;
      const a: number = triangle.vertices[k]!;
      const b: number = triangle.vertices[next]!;
      const pair: string = `${Math.min(a, b)}/${Math.max(a, b)}`;
      const turn: number =
        (triangle.lifts[next]! - triangle.lifts[k]!) * (a < b ? 1 : -1);
      const known: number | undefined = projected.get(pair);
      if (known !== undefined && known !== turn)
        return refuseGeometry(
          "mesh",
          "distinct cover edges project onto one straight global mesh edge",
          { path, value: { a, b, turn } },
        );
      projected.set(pair, turn);
    }
  }
  const opening: IAutoMovieResult<IAutoMovieOpenSolidMeshResult, IAutoMovieGeometryError, null> =
    openSolidMesh(
      prepared.chart,
      triangles,
      plan.constraints,
      prepared.trim.length,
      prepared.domain.length,
      input.stations[0]!,
      input.stations[input.stations.length - 1]!,
      input.surface.period,
    );
  if (!opening.success) return opening;
  const opened: IAutoMovieOpenSolidMeshResult = opening.value;

  // Stage every mapping and tuple before the first mutation of public buffers.
  const ids: Map<number, number> = new Map();
  const added: number[] = [];
  /** Map a prepared vertex id to its final index, assigning new ones. */
  function resolve(id: number): number {
    if (id < prepared.base) return id;
    const previous: number | undefined = ids.get(id);
    if (previous !== undefined) return previous;
    const assigned: number = prepared.base + added.length;
    ids.set(id, assigned);
    added.push(id);
    return assigned;
  }
  const indices: AutoMovieVector3Tuple[] = triangles.map(
    (triangle: IAutoMovieSolidMeshPlan.ITriangle): AutoMovieVector3Tuple => [
      resolve(triangle.vertices[0]),
      resolve(triangle.vertices[1]),
      resolve(triangle.vertices[2]),
    ],
  );

  // Publish one index order independently of commuting ear removals. Only fresh
  // global index triples rotate; native covers, vertex insertion and geometry stay fixed.
  for (const triangle of indices) {
    const [a, b, c] = triangle;
    if (b < a && b < c) {
      triangle[0] = b;
      triangle[1] = c;
      triangle[2] = a;
    } else if (c < a && c < b) {
      triangle[0] = c;
      triangle[1] = a;
      triangle[2] = b;
    }
  }
  indices.sort(
    (a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): number =>
      a[0] - b[0] || a[1] - b[1] || a[2] - b[2],
  );
  const open: IAutoMovieSolidMesh.IOpen[] = opened.cycles.map(
    (cycle: IAutoMovieSolidMesh.IOpen): IAutoMovieSolidMesh.IOpen => ({
      ...cycle,
      vertices: cycle.vertices.map(resolve),
    }),
  );
  const positive: boolean =
    input.surface.orientation * (input.inverted === true ? -1 : 1) > 0;
  for (const triangle of indices)
    for (let corner: number = 0; corner < 3; corner++) {
      const a: number = triangle[corner]!;
      const b: number = triangle[(corner + 1) % 3]!;
      const key: string = positive ? `${a}/${b}` : `${b}/${a}`;
      if ((directed.get(key) ?? 0) !== 0 || fresh.has(key))
        return refuseGeometry(
          "mesh",
          "published global edge already has this directed incidence",
          { path, value: { a, b } },
        );
      fresh.add(key);
    }
  for (const id of added)
    if (!prepared.samples.has(id))
      return refuseGeometry("mesh", "planned vertex has no prepared source point", { path, value: id });

  if (indices.length !== 0 || open.length !== 0) {
    const owner: number = solidMeshWriteOwner(mesh, input.surface);
    for (const id of added) {
      const sample: NonNullable<ReturnType<typeof prepared.samples.get>> =
        prepared.samples.get(id)!;
      solidMeshWriteVertex(
        mesh,
        sample.point,
        owner,
        sample.chart[0],
        sample.chart[1],
      );
    }
    solidMeshWriteEmit(
      mesh,
      indices,
      input.surface.orientation * (input.inverted === true ? -1 : 1),
      true,
    );
  }
  if (opened.partial)
    return {
      ...refuseGeometry(
        "mesh",
        "partial periodic endpoint boundary cannot be capped or bridged; admitted face remains partial",
        { path, value: open },
      ),
      value: open,
    };
  return { success: true, value: open };
}
