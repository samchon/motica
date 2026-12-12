import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  AutoMovieVector3Tuple,
  IAutoMovieGridSolidMeshGrid,
  IAutoMovieGridSolidMeshSample,
  IAutoMovieSolidMesh,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieSolidMeshLoop,
  IAutoMovieSolidMeshPlan,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidMeshAuthorities } from "../../geometry/AutoMovieEngineSolidMeshAuthorities";
import { AutoMovieEngineSolidMeshConstraints } from "../../geometry/AutoMovieEngineSolidMeshConstraints";
import { AutoMovieEngineSolidMeshLoop } from "../../geometry/AutoMovieEngineSolidMeshLoop";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { solidCyclePreparePolyline } from "../solid-cycle/solidCyclePreparePolyline";
import { GRID_SOLID_MESH_BEND } from "./GRID_SOLID_MESH_BEND";
import { GRID_SOLID_MESH_DIAGONAL_ROUNDING } from "./GRID_SOLID_MESH_DIAGONAL_ROUNDING";
import type { IGridSolidMeshCut } from "./IGridSolidMeshCut";
import type { IGridSolidMeshSums } from "./IGridSolidMeshSums";
import { domainSolidMesh } from "./domainSolidMesh";
import { gridSolidMeshBend } from "./gridSolidMeshBend";
import { gridSolidMeshCopy } from "./gridSolidMeshCopy";
import { gridSolidMeshInterval } from "./gridSolidMeshInterval";
import { gridSolidMeshTouches } from "./gridSolidMeshTouches";

export function gridSolidMesh(
  mesh: IAutoMovieSolidMesh.IMesh,
  input: IAutoMovieSolidMesh.IFace,
): IAutoMovieResult<IAutoMovieGridSolidMeshGrid | null, IAutoMovieGeometryError, null> {
  const { surface, stations, phases, loops }: IAutoMovieSolidMesh.IFace = input;
  const period: number | undefined = surface.period;
  if (
    mesh.positions.length % 3 !== 0 ||
    mesh.coordinates.length !== mesh.positions.length
  )
    return refuseGeometry("mesh", "face requires aligned indexed position/chart buffers");
  if (
    (period !== undefined && period <= 0) ||
    (surface.orientation !== 1 && surface.orientation !== -1)
  )
    return refuseGeometry("mesh", "face needs a positive period and a declared orientation sign");
  if (
    stations.some(
      (value: number, k: number): boolean => k > 0 && value <= stations[k - 1]!,
    ) ||
    phases.some(
      (value: number, k: number): boolean => k > 0 && value <= phases[k - 1]!,
    )
  )
    return refuseGeometry("mesh", "face grid needs strictly increasing coordinates");
  if (stations.length < 2 || phases.length < 2)
    return { success: true, value: null };
  if (
    period !== undefined &&
    (phases.length < 3 || phases[phases.length - 1]! - phases[0]! >= period)
  )
    return refuseGeometry("mesh", "periodic face needs at least three phases inside one unrepeated period");
  const base: number = mesh.positions.length / 3;
  const chart: Map<number, Readonly<AutoMovieVector2Tuple>> = new Map();
  const collected: IAutoMovieResult<IAutoMovieSolidMeshConstraints.ISegment[], IAutoMovieGeometryError, null> =
    AutoMovieEngineSolidMeshAuthorities.collect(mesh, loops, chart, period);
  if (!collected.success) return collected;
  const trim: IAutoMovieSolidMeshConstraints.ISegment[] = collected.value;
  const authorityResult: IAutoMovieResult<IAutoMovieSolidMeshConstraints.ISegment[], IAutoMovieGeometryError, null> = AutoMovieEngineSolidMeshAuthorities.domainSegments(
    mesh,
    input,
    chart,
    period,
  );
  if (!authorityResult.success) return authorityResult;
  const domainAuthorities: IAutoMovieSolidMeshConstraints.ISegment[] =
    authorityResult.value;
  const barriers: IAutoMovieSolidMeshConstraints.ISegment[] =
    domainAuthorities.length === 0 ? trim : [...trim, ...domainAuthorities];
  const jets: IAutoMovieSolidSurface.IJet[][] = [];
  for (const u of stations) {
    const row: IAutoMovieSolidSurface.IJet[] = [];
    for (const v of phases) {
      const read = surface.jet(u, v);
      if (!read.success) return read;
      const copied: IAutoMovieResult<IAutoMovieSolidSurface.IJet, IAutoMovieGeometryError, null> = gridSolidMeshCopy(
        read.value,
      );
      if (!copied.success) return copied;
      row.push(copied.value);
    }
    jets.push(row);
  }
  // The uniform metric of residual legalization (George and Borouchaki 1998,
  // Delaunay Triangulation and Meshing): mean |S_u|^2 and |S_v|^2 over the
  // copied grid jets, unrounded so the scale follows the length unit.
  let first: number = 0;
  let second: number = 0;
  for (const row of jets)
    for (const jet of row) {
      first += AutoMovieEngineSolidVector.norm(jet.u) ** 2;
      second += AutoMovieEngineSolidVector.norm(jet.v) ** 2;
    }
  // A grid without second-direction jets has a zero metric, or none at all
  // when it has no first-direction jets either.
  if (second === 0)
    return refuseGeometry("mesh", "face grid has no representable uniform metric");
  const metric: number = Math.sqrt(second / first);
  const samples: Map<number, IAutoMovieGridSolidMeshSample> = new Map();
  const reserved: Map<number, number> = new Map();
  const authorities: Map<string, number> = new Map();
  function coordinateKey(u: number, v: number): string {
    return `${u}/${period === undefined ? v : v - period * Math.floor((v - phases[0]!) / period)}`;
  }
  for (const [id, point] of chart) {
    const key: string = coordinateKey(point[0], point[1]);
    const known: number | undefined = authorities.get(key);
    if (known !== undefined && known !== id)
      return refuseGeometry("mesh", "face has coincident distinct source authorities");
    authorities.set(key, id);
  }
  function at(i: number, j: number): number {
    const column: number = j % phases.length;
    const key: number = i * phases.length + column;
    const previous: number | undefined = reserved.get(key);
    if (previous !== undefined) return previous;
    const point: Readonly<AutoMovieVector2Tuple> = [
      stations[i]!,
      phases[column]!,
    ];
    const authority: number | undefined = authorities.get(
      coordinateKey(point[0], point[1]),
    );
    const id: number = authority ?? base + samples.size;
    if (authority === undefined) {
      samples.set(id, { point: jets[i]![column]!.p, chart: point });
      chart.set(id, point);
    }
    reserved.set(key, id);
    return id;
  }

  // A quadrilateral's own first fundamental form: the least-squares linear map from its four chart points to their skin points about
  // their centroids, `J = (sum dX dC^T)(sum dC dC^T)^-1`, read as the shear and scale of `J^T J` over its first entry.
  function point(id: number): readonly number[] | undefined {
    return id < base
      ? [
          mesh.positions[3 * id]!,
          mesh.positions[3 * id + 1]!,
          mesh.positions[3 * id + 2]!,
        ]
      : samples.get(id)?.point;
  }
  function local(
    ids: readonly number[],
    charts: readonly Readonly<AutoMovieVector2Tuple>[],
  ): IAutoMovieSolidMeshPlan.IMetric {
    const skins: (readonly number[] | undefined)[] = ids.map(point);
    if (
      skins.some((x: readonly number[] | undefined): boolean => x === undefined)
    )
      return { shear: 0, scale: metric };
    const n: number = charts.length;
    const cu: number =
      charts.reduce(
        (s: number, c: Readonly<AutoMovieVector2Tuple>): number => s + c[0],
        0,
      ) / n;
    const cv: number =
      charts.reduce(
        (s: number, c: Readonly<AutoMovieVector2Tuple>): number => s + c[1],
        0,
      ) / n;
    const mean: number[] = [0, 1, 2].map(
      (a: number): number =>
        skins.reduce(
          (s: number, x: readonly number[] | undefined): number => s + x![a]!,
          0,
        ) / n,
    );
    let suu: number = 0;
    let suv: number = 0;
    let svv: number = 0;
    const xu: number[] = [0, 0, 0];
    const xv: number[] = [0, 0, 0];
    charts.forEach((c: Readonly<AutoMovieVector2Tuple>, k: number): void => {
      const du: number = c[0] - cu;
      const dv: number = c[1] - cv;
      suu += du * du;
      suv += du * dv;
      svv += dv * dv;
      for (let a: number = 0; a < 3; a++) {
        const dx: number = skins[k]![a]! - mean[a]!;
        xu[a] = xu[a]! + dx * du;
        xv[a] = xv[a]! + dx * dv;
      }
    });
    const det: number = suu * svv - suv * suv;
    if (det <= 0) return { shear: 0, scale: metric };
    const su: number[] = [0, 1, 2].map(
      (a: number): number => (xu[a]! * svv - xv[a]! * suv) / det,
    );
    const sv: number[] = [0, 1, 2].map(
      (a: number): number => (xv[a]! * suu - xu[a]! * suv) / det,
    );
    const e: number = su[0]! ** 2 + su[1]! ** 2 + su[2]! ** 2;
    const f: number = su[0]! * sv[0]! + su[1]! * sv[1]! + su[2]! * sv[2]!;
    const g: number = sv[0]! ** 2 + sv[1]! ** 2 + sv[2]! ** 2;
    const shear: number = f / e;
    const scale: number = Math.sqrt(g / e - shear * shear);
    return scale > 0 ? { shear, scale } : { shear: 0, scale: metric };
  }
  const classify: IAutoMovieSolidMeshLoop.Classifier =
    AutoMovieEngineSolidMeshLoop.prepare(loops, period);
  const du: number[] = stations.map((u: number, i: number): number =>
    Math.min(
      ...[stations[i - 1], stations[i + 1]]
        .flatMap((value: number | undefined): number[] =>
          value === undefined ? [] : [value],
        )
        .map((value: number): number => Math.abs(value - u)),
    ),
  );
  const dv: number[] = phases.map((v: number, j: number): number =>
    Math.abs(
      (phases[j + 1] ??
        (period === undefined ? phases[j - 1]! : phases[0]! + period)) - v,
    ),
  );
  if (
    period !== undefined &&
    dv.some((gap: number): boolean => gap > period / 2)
  )
    return refuseGeometry("mesh", "periodic face grid exceeds the local half-period family");
  const kept: boolean[][] = stations.map((u: number, i: number): boolean[] =>
    phases.map((v: number, j: number): boolean =>
      classify(
        u,
        v,
        jets[i]![j]!,
        0.5 *
          Math.min(
            AutoMovieEngineSolidVector.norm(jets[i]![j]!.u) * du[i]!,
            AutoMovieEngineSolidVector.norm(jets[i]![j]!.v) * dv[j]!,
          ),
      ),
    ),
  );
  const columns: number =
    period === undefined ? phases.length - 1 : phases.length;
  const cells: boolean[][] = Array.from(
    { length: stations.length - 1 },
    (): boolean[] => new Array<boolean>(columns).fill(false),
  );
  const full: IAutoMovieSolidMeshPlan.ITriangle[] = [];
  const cuts: IGridSolidMeshCut[] = [];
  const boundary: Map<string, IAutoMovieSolidMeshConstraints.ISegment> =
    new Map();

  // The barriers each station interval can meet, in their own order: a
  // barrier whose station range misses an interval touches none of its cells,
  // so each cell reads only its interval's few instead of the face's all.
  const crossing: number[][] = Array.from(
    { length: Math.max(0, stations.length - 1) },
    (): number[] => [],
  );
  for (const [index, edge] of barriers.entries()) {
    const a: Readonly<AutoMovieVector2Tuple> | undefined = chart.get(edge.a);
    const b: Readonly<AutoMovieVector2Tuple> | undefined = chart.get(edge.b);
    // A barrier without both chart points is offered to every interval, so
    // the cell test meets it exactly as before.
    const low: number =
      a === undefined || b === undefined ? -Infinity : Math.min(a[0], b[0]);
    const high: number =
      a === undefined || b === undefined ? Infinity : Math.max(a[0], b[0]);
    for (let i: number = 0; i + 1 < stations.length; i++)
      if (high >= stations[i]! && low <= stations[i + 1]!)
        crossing[i]!.push(index);
  }
  for (let i: number = 0; i + 1 < stations.length; i++)
    for (let j: number = 0; j < columns; j++) {
      const next: number = (j + 1) % phases.length;
      if (
        !(
          kept[i]![j]! &&
          kept[i + 1]![j]! &&
          kept[i + 1]![next]! &&
          kept[i]![next]!
        )
      )
        continue;
      const touched: boolean = gridSolidMeshTouches(
        chart,
        barriers,
        crossing[i]!,
        stations[i]!,
        stations[i + 1]!,
        phases[j]!,
        phases[j + 1] ?? phases[0]! + period!,
        period,
        trim.length,
      );
      if (touched) continue;
      cells[i]![j] = true;
      const a: number = at(i, j);
      const b: number = at(i + 1, j);
      const c: number = at(i + 1, next);
      const d: number = at(i, next);
      const wrap: number = next === 0 ? 1 : 0;

      // A full cell is cut from its first corner unless its other diagonal
      // bends the cell's two triangles against each other by well under half
      // as much (`BEND`). Cut always from its first corner, a cell sheared by
      // a chart whose phase lines wind round the part took the diagonal
      // across the skin's curve, and its two triangles stood at different
      // slopes in a check over the whole face (f1's deltoid). Cut by the sign
      // of the Delaunay test in the cell's own form, nearly square cells took
      // either diagonal by rounding, and where the choice changed a zigzag
      // line ran across the face (f1's upper lip).
      // A cell neither of whose splits is clearly flatter takes the diagonal its face's other such cells take, decided once for the face
      // below (`DIAGONAL`), so the rule reads the geometry alone and a chart and its mirror image cut mirror-image cells.
      const [pa, pb, pc, pd]: AutoMovieVector3Tuple[] = [
        jets[i]![j]!.p,
        jets[i + 1]![j]!.p,
        jets[i + 1]![next]!.p,
        jets[i]![next]!.p,
      ];
      const [first, other]: number[] = [
        gridSolidMeshBend(pa, pb, pc, pd),
        gridSolidMeshBend(pb, pc, pd, pa),
      ];
      cuts.push({
        a,
        b,
        c,
        d,
        wrap,
        choice:
          other < GRID_SOLID_MESH_BEND * first
            ? "other"
            : first < GRID_SOLID_MESH_BEND * other
              ? "first"
              : "tie",
        first: AutoMovieEngineSolidVector.norm(AutoMovieEngineSolidVector.sub(pc, pa)),
        other: AutoMovieEngineSolidVector.norm(AutoMovieEngineSolidVector.sub(pd, pb)),
      });
      for (const edge of [
        { a, b, turn: 0 },
        { a: b, b: c, turn: wrap },
        { a: c, b: d, turn: 0 },
        { a: d, b: a, turn: -wrap },
      ]) {
        const key: string =
          edge.a < edge.b
            ? `${edge.a}/${edge.b}/${edge.turn}`
            : `${edge.b}/${edge.a}/${-edge.turn}`;
        if (boundary.has(key)) boundary.delete(key);
        else boundary.set(key, edge);
      }
    }

  // The face's undecided cells all take the diagonal family that is the shorter in sum over them (`DIAGONAL`). The sums are compared
  // relatively: on a face whose two families are equally long (a prism's or a cylinder's cells) they differ only by rounding, which
  // changes with the face's size, so an exact comparison cut the same face differently at two scales.
  const ties: IGridSolidMeshCut[] = cuts.filter(
    (cut: (typeof cuts)[number]): boolean => cut.choice === "tie",
  );
  const sums: IGridSolidMeshSums = {
    first: ties.reduce(
      (sum: number, cut: IGridSolidMeshCut): number =>
        sum + cut.first,
      0,
    ),
    other: ties.reduce(
      (sum: number, cut: IGridSolidMeshCut): number =>
        sum + cut.other,
      0,
    ),
  };
  const tie: "first" | "other" =
    sums.other < sums.first * (1 - GRID_SOLID_MESH_DIAGONAL_ROUNDING)
      ? "other"
      : "first";
  for (const cut of cuts)
    if ((cut.choice === "tie" ? tie : cut.choice) === "other")
      full.push(
        { vertices: [cut.a, cut.b, cut.d], lifts: [0, 0, cut.wrap] },
        { vertices: [cut.b, cut.c, cut.d], lifts: [0, cut.wrap, cut.wrap] },
      );
    else
      full.push(
        { vertices: [cut.a, cut.b, cut.c], lifts: [0, 0, cut.wrap] },
        { vertices: [cut.a, cut.c, cut.d], lifts: [0, cut.wrap, cut.wrap] },
      );
  const readers: ((u: number, v: number) => boolean)[] = loops.map(
    (loop: IAutoMovieSolidMesh.ILoop): ((u: number, v: number) => boolean) =>
      solidCyclePreparePolyline(loop, period),
  );
  function source(u: number, v: number): boolean {
    return (
      u >= stations[0]! &&
      u <= stations[stations.length - 1]! &&
      (period !== undefined ||
        (v >= phases[0]! && v <= phases[phases.length - 1]!)) &&
      readers.every((reader: (u: number, v: number) => boolean): boolean =>
        reader(u, v),
      )
    );
  }
  function residual(u: number, v: number): boolean {
    if (
      u < stations[0]! ||
      u > stations[stations.length - 1]! ||
      (period === undefined &&
        (v < phases[0]! || v > phases[phases.length - 1]!))
    )
      return false;
    const phase: number =
      period === undefined
        ? v
        : v - period * Math.floor((v - phases[0]!) / period);
    if (
      cells[gridSolidMeshInterval(stations, u)]![
        gridSolidMeshInterval(phases, phase, period !== undefined)
      ] === true
    )
      return false;
    return source(u, v);
  }
  const domain: IAutoMovieResult<IAutoMovieSolidMeshConstraints.ISegment[], IAutoMovieGeometryError, null> =
    domainSolidMesh(chart, barriers, stations, phases, at, period);
  if (!domain.success) return domain;
  const interior: number[] = [];
  for (let i: number = 0; i < stations.length; i++)
    for (let j: number = 0; j < phases.length; j++) {
      if (
        reserved.has(i * phases.length + j) ||
        !kept[i]![j]! ||
        !residual(stations[i]!, phases[j]!)
      )
        continue;
      const contact: IAutoMovieResult<boolean, IAutoMovieGeometryError, null> =
        AutoMovieEngineSolidMeshConstraints.contains(
          chart,
          barriers,
          [stations[i]!, phases[j]!],
          period,
        );
      if (!contact.success) return contact;
      if (!contact.value) interior.push(at(i, j));
    }
  return {
    success: true,
    value: {
      base,
      chart,
      samples,
      trim,
      domain: domain.value,
      boundary: [...boundary.values()],
      full,
      interior,
      source,
      residual,
      metric,
      local,
    },
  };
}
