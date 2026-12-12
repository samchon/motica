import type {
  AutoMovieBernsteinGrid64,
  AutoMovieBernsteinPolynomial64,
  AutoMovieCubicBezierControls3,
  AutoMovieVector3Tuple,
  IAutoMovieCubicBezierCurve64,
  IAutoMovieCurveGrid64,
  IAutoMovieGeometryError,
  IAutoMovieMesh,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineBernsteinAlgebra64 } from "../../../geometry/AutoMovieEngineBernsteinAlgebra64";
import { AutoMovieEngineBernsteinGrid64 } from "../../../geometry/AutoMovieEngineBernsteinGrid64";
import { AutoMovieEngineBernsteinSubdivision64 } from "../../../geometry/AutoMovieEngineBernsteinSubdivision64";
import { AutoMovieEnginePchipField64 } from "../../../geometry/AutoMovieEnginePchipField64";
import { AutoMovieEngineMath } from "../../../math/AutoMovieEngineMath";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { admitNormalizedPhases64 } from "../engineCurve/admitNormalizedPhases64";
import { clone as clone64 } from "../engineCurveMath64/clone";
import { scale as scale64 } from "../engineCurveMath64/scale";
import { sub as sub64 } from "../engineCurveMath64/sub";
import type { CurveGrid64Row } from "./CurveGrid64Row";
import type { CurveGrid64SpanFamily } from "./CurveGrid64SpanFamily";

/** Tessellate one admitted curve grid. */
export function tessellate(
  input: IAutoMovieCurveGrid64.IInput,
): IAutoMovieResult<IAutoMovieCurveGrid64.IResult, IAutoMovieGeometryError, null> {
  const paths: readonly IAutoMovieCubicBezierCurve64[] = input.paths;
  const stations: readonly number[] = input.stations;
  const periodic: boolean = input.period !== undefined;
  const count: number = paths.length;
  const named: boolean = input.name.trim().length !== 0;
  if (!named || !input.topologyDomain.trim())
    return refuseGeometry("surface", "Named grid and physical instance domain required", {
      path: named ? "$input.topologyDomain" : "$input.name",
      value: named ? input.topologyDomain : input.name,
    });
  if (count < (periodic ? 3 : 2) || stations.length !== count)
    return refuseGeometry("surface", "Corresponding station paths required", {
      path: "$input.paths",
      value: count,
    });
  if (input.resolutionMm <= 0 || input.maxVertices < 4)
    return refuseGeometry("surface", "Positive spacing and vertex budget required", {
      path: input.resolutionMm <= 0 ? "$input.resolutionMm" : "$input.maxVertices",
      value: input.resolutionMm <= 0 ? input.resolutionMm : input.maxVertices,
    });
  if (
    stations.some(
      (x: number, i: number): boolean => i > 0 && x <= stations[i - 1]!,
    )
  )
    return refuseGeometry("surface", "Increasing station coordinates required", {
      path: "$input.stations",
      value: stations,
    });
  const period: number = input.period ?? 0;
  if (
    periodic &&
    (period <= 0 || period <= stations[count - 1]! - stations[0]!)
  )
    return refuseGeometry("surface", "Explicit complete station period required", {
      path: "$input.period",
      value: period,
    });
  if (input.guides.some((u: number): boolean => u < 0 || u > 1))
    return refuseGeometry("surface", "Normalized guide coordinates required", {
      path: "$input.guides",
      value: input.guides,
    });
  const stationEnd: number = periodic
    ? stations[0]! + period
    : stations.at(-1)!;
  if (
    input.stationSamples?.some(
      (x: number): boolean => x < stations[0]! || x > stationEnd,
    )
  )
    return refuseGeometry("surface",
      "Additional station samples must lie inside the supported chart",
      { path: "$input.stationSamples", value: input.stationSamples },
    );
  const partitions: number[][] = [];
  for (const [index, path] of paths.entries()) {
    const address: string = `$input.paths[${index}]`;
    if (!path.name.trim())
      return refuseGeometry("surface", "Explicit curve identity, topology and units required", {
        path: `${address}.name`, value: path.name,
      });
    if (path.closed || path.phaseUnit !== "normalized")
      return refuseGeometry("surface", "Open normalized millimetre cubic paths required", {
        path: address, value: path,
      });
    const phases = admitNormalizedPhases64(path.phaseIntervals, path.spans.length, `${address}.phaseIntervals`);
    if (!phases.success) return phases;
    partitions.push(phases.value);
  }
  function budget(reason: string, required: number): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> {
    return refuseGeometry("mesh", reason, {
      path: "$input.maxVertices",
      value: { maximum: input.maxVertices, required },
    });
  }
  const common: number[] = [...new Set(partitions.flat())].sort(
    (a: number, b: number): number => a - b,
  );
  const nets: AutoMovieBernsteinPolynomial64[][] = paths.map(
    (path: IAutoMovieCubicBezierCurve64): AutoMovieBernsteinPolynomial64[] =>
      path.spans.map(
        (span: AutoMovieCubicBezierControls3): AutoMovieBernsteinPolynomial64 =>
          span.map(clone64),
      ),
  );
  function locate(knots: readonly number[], value: number): number {
    let lo: number = 0;
    let hi: number = knots.length - 2;
    while (lo < hi) {
      const middle: number = Math.floor((lo + hi + 1) / 2);
      if (knots[middle]! <= value) lo = middle;
      else hi = middle - 1;
    }
    return lo;
  }
  function norm(p: readonly number[]): number {
    return Math.hypot(p[0]!, p[1]!, p[2]!);
  }
  /**
   * Cross two generated edges, or null once an edge or product overflows.
   *
   * The check runs before opposite infinities can meet.
   */
  function cross(
    a: AutoMovieVector3Tuple,
    b: AutoMovieVector3Tuple,
  ): AutoMovieVector3Tuple | null {
    const products: number[] = [
      a[1] * b[2],
      a[2] * b[1],
      a[2] * b[0],
      a[0] * b[2],
      a[0] * b[1],
      a[1] * b[0],
    ];
    // Detects overflow of this code's own edges and products, not an invalid
    // input.
    if (
      a.some(AutoMovieEngineMath.overflowsBinary64) ||
      b.some(AutoMovieEngineMath.overflowsBinary64) ||
      products.some(AutoMovieEngineMath.overflowsBinary64)
    )
      return null;
    return [
      products[0]! - products[1]!,
      products[2]! - products[3]!,
      products[4]! - products[5]!,
    ];
  }
  const pathLength: number = Math.max(
    ...paths.map((path: IAutoMovieCubicBezierCurve64): number =>
      path.spans.reduce(
        (total: number, span: AutoMovieCubicBezierControls3): number =>
          total +
          span
            .slice(1)
            .reduce(
              (
                sum: number,
                p: Readonly<AutoMovieVector3Tuple>,
                i: number,
              ): number => sum + norm(sub64(p, span[i]!)),
              0,
            ),
        0,
      ),
    ),
  );
  const pathSteps: number = Math.max(
    1,
    Math.ceil(pathLength / input.resolutionMm),
  );
  if (pathSteps + 1 > input.maxVertices)
    return budget("Requested path sampling exceeds vertex budget", pathSteps + 1);
  const us: number[] = [
    ...new Set([
      0,
      1,
      ...input.guides,
      ...Array.from(
        { length: pathSteps + 1 },
        (_: unknown, i: number): number => i / pathSteps,
      ),
    ]),
  ].sort((a: number, b: number): number => a - b);
  // Every admitted station contributes at least one output row, independently
  // of displacement refinement and additional station samples.
  if (count * us.length > input.maxVertices)
    return budget("Requested station sampling exceeds vertex budget", count * us.length);
  const guides: Set<number> = new Set(input.guides);
  const intervalCount: number = count - (periodic ? 0 : 1);
  function stationAt(index: number): number {
    return stations[index % count]! + Math.floor(index / count) * period;
  }
  function sourceAt(index: number, u: number): AutoMovieVector3Tuple {
    const j: number = index % count;
    const k: number = locate(partitions[j]!, u);
    const t: number =
      (u - partitions[j]![k]!) / (partitions[j]![k + 1]! - partitions[j]![k]!);
    return AutoMovieEngineBernsteinAlgebra64.value(nets[j]![k]!, t);
  }
  const rows: CurveGrid64Row[] = [];
  const stationSamples: number[] = [...new Set(input.stationSamples ?? [])]
    .sort((a: number, b: number): number => a - b);
  let nextSample: number = 0;
  for (let j: number = 0; j < intervalCount; j++) {
    const lower: number = stationAt(j);
    const upper: number = stationAt(j + 1);
    let displacement: number = 0;
    for (const u of us)
      displacement = Math.max(
        displacement,
        norm(sub64(sourceAt(j + 1, u), sourceAt(j, u))),
      );
    const steps: number = Math.max(
      1,
      Math.ceil((3 * displacement) / input.resolutionMm),
    );
    const minimumVertices: number = (rows.length + steps + 1) * us.length;
    if (minimumVertices > input.maxVertices)
      return budget("Requested station sampling exceeds vertex budget", minimumVertices);
    const firstSample: number = nextSample;
    while (nextSample < stationSamples.length && stationSamples[nextSample]! < upper)
      nextSample++;
    const sampleStations: number[] = [
      ...new Set([
        ...stationSamples.slice(firstSample, nextSample),
        ...Array.from(
          { length: steps },
          (_: unknown, k: number): number =>
            lower + ((upper - lower) * k) / steps,
        ),
      ]),
    ].sort((a: number, b: number): number => a - b);
    const sampledVertices: number = (rows.length + sampleStations.length + (periodic ? 0 : 1)) * us.length;
    if (sampledVertices > input.maxVertices)
      return budget("Additional station sampling exceeds vertex budget", sampledVertices);
    for (const x of sampleStations)
      rows.push({
        interval: j,
        t: (x - lower) / (upper - lower),
        station: x,
      });
  }
  if (!periodic)
    rows.push({ interval: intervalCount - 1, t: 1, station: stations.at(-1)! });
  const vertexCount: number = rows.length * us.length;
  const positions: number[] = new Array<number>(vertexCount * 3);
  const normalSums: number[] = new Array<number>(vertexCount * 3).fill(0);
  const incidences: Uint32Array = new Uint32Array(vertexCount);
  const overflowedNormalSums: Uint8Array = new Uint8Array(vertexCount);
  const indices: number[] = [];
  const boundaries: IAutoMovieCurveGrid64.IResult["boundaries"] = {
    pathStart: { positions: [], pathPartials: [], stationPartials: [] },
    pathEnd: { positions: [], pathPartials: [], stationPartials: [] },
    stationFirst: { positions: [], pathPartials: [], stationPartials: [] },
    stationLast: { positions: [], pathPartials: [], stationPartials: [] },
  };
  const lines: IAutoMovieCurveGrid64.IResult["construction"]["lines"] =
    paths.map(
      (
        path: IAutoMovieCubicBezierCurve64,
      ): IAutoMovieCurveGrid64.IResult["construction"]["lines"][number] => ({
        id: path.name,
        closed: false,
        points: [],
      }),
    );
  let activeSpan: number = -1;
  let family: CurveGrid64SpanFamily = { grids: [] };
  let evaluatedSpans: number = 0;
  function buildSpan(index: number): CurveGrid64SpanFamily {
    const a: number = common[index]!;
    const b: number = common[index + 1]!;
    const controls: AutoMovieBernsteinPolynomial64[] = paths.map(
      (
        _path: IAutoMovieCubicBezierCurve64,
        j: number,
      ): AutoMovieBernsteinPolynomial64 => {
        const k: number = locate(partitions[j]!, a);
        const start: number = partitions[j]![k]!;
        const width: number = partitions[j]![k + 1]! - start;
        return AutoMovieEngineBernsteinSubdivision64.restrict(
          nets[j]![k]!,
          (a - start) / width,
          (b - start) / width,
        );
      },
    );
    const values: number[][] = controls.map(
      (poly: AutoMovieBernsteinPolynomial64): number[] => poly.flat(),
    );
    const coordinates: number[] = periodic
      ? [-1, 0, 1].flatMap((turn: number): number[] =>
          stations.map((x: number): number => x + turn * period),
        )
      : [...stations];
    const field: AutoMovieEnginePchipField64 = new AutoMovieEnginePchipField64(
      coordinates,
      periodic ? [...values, ...values, ...values] : values,
    );
    const derivatives: AutoMovieBernsteinPolynomial64[] = controls.map(
      (
        _: AutoMovieBernsteinPolynomial64,
        j: number,
      ): AutoMovieBernsteinPolynomial64 =>
        Array.from(
          { length: 4 },
          (_unused: unknown, k: number): AutoMovieVector3Tuple =>
            clone64(
              field.derivatives[j + (periodic ? count : 0)]!.slice(
                k * 3,
                k * 3 + 3,
              ),
            ),
        ),
    );
    const grids: AutoMovieBernsteinGrid64[] = Array.from(
      { length: intervalCount },
      (_: unknown, j: number): AutoMovieBernsteinGrid64 =>
        AutoMovieEngineBernsteinGrid64.hermite(
          controls[j]!,
          controls[(j + 1) % count]!,
          derivatives[j]!,
          derivatives[(j + 1) % count]!,
          stationAt(j + 1) - stationAt(j),
        ),
    );
    return { grids };
  }
  for (let i: number = 0; i < us.length; i++) {
    const u: number = us[i]!;
    const span: number = locate(common, u);
    if (span !== activeSpan) {
      activeSpan = span;
      family = buildSpan(span);
      evaluatedSpans++;
    }
    const t: number = (u - common[span]!) / (common[span + 1]! - common[span]!);
    const guide:
      | IAutoMovieCurveGrid64.IResult["construction"]["lines"][number]
      | undefined = guides.has(u)
        ? { id: `${input.name}.guide.${u}`, closed: periodic, points: [] }
        : undefined;
    for (let j: number = 0; j < count; j++)
      lines[j]!.points.push(scale64(sourceAt(j, u), 0.001));
    for (let r: number = 0; r < rows.length; r++) {
      const row: CurveGrid64Row = rows[r]!;
      const p: AutoMovieVector3Tuple = scale64(
        AutoMovieEngineBernsteinAlgebra64.value(
          AutoMovieEngineBernsteinGrid64.gridValue(
            family.grids[row.interval]!,
            row.t,
          ),
          t,
        ),
        0.001,
      );
      const offset: number = (r * us.length + i) * 3;
      for (let axis: number = 0; axis < 3; axis++)
        positions[offset + axis] = p[axis]!;
      if (guide) guide.points.push(p);
      if (
        i === 0 ||
        i === us.length - 1 ||
        r === 0 ||
        (!periodic && r === rows.length - 1)
      ) {
        const poly: AutoMovieBernsteinPolynomial64 = AutoMovieEngineBernsteinGrid64.gridValue(
          family.grids[row.interval]!,
          row.t,
        );
        const du: AutoMovieVector3Tuple = scale64(
          AutoMovieEngineBernsteinAlgebra64.value(
            AutoMovieEngineBernsteinAlgebra64.tangent(
              poly,
              1 / (common[span + 1]! - common[span]!),
            ),
            t,
          ),
          0.001,
        );
        const dv: AutoMovieVector3Tuple = scale64(
          AutoMovieEngineBernsteinAlgebra64.value(
            AutoMovieEngineBernsteinGrid64.gridValue(
              AutoMovieEngineBernsteinGrid64.gridTangent(
                family.grids[row.interval]!,
                1 / (stationAt(row.interval + 1) - stationAt(row.interval)),
              ),
              row.t,
            ),
            t,
          ),
          0.001,
        );
        const targets: IAutoMovieCurveGrid64.IResult["boundaries"]["pathStart"][] =
          [];
        if (i === 0) targets.push(boundaries.pathStart);
        if (i === us.length - 1) targets.push(boundaries.pathEnd);
        if (r === 0) targets.push(boundaries.stationFirst);
        if (!periodic && r === rows.length - 1)
          targets.push(boundaries.stationLast);
        for (const target of targets) {
          target.positions.push(clone64(p));
          target.pathPartials.push(clone64(du));
          target.stationPartials.push(clone64(dv));
        }
      }
    }
    if (guide) lines.push(guide);
  }
  let omittedZeroAreaTriangles: number = 0;
  let minimumTriangleAreaMm2: number = Number.MAX_VALUE;
  function emit(a: number, b: number, c: number): void {
    const pa: AutoMovieVector3Tuple = clone64(
      positions.slice(a * 3, a * 3 + 3),
    );
    const pb: AutoMovieVector3Tuple = clone64(
      positions.slice(b * 3, b * 3 + 3),
    );
    const pc: AutoMovieVector3Tuple = clone64(
      positions.slice(c * 3, c * 3 + 3),
    );
    const n: AutoMovieVector3Tuple | null = cross(sub64(pb, pa), sub64(pc, pa));
    const magnitude: number = n === null ? Infinity : norm(n);
    // The upper test detects overflow of this code's own cross product, not
    // an invalid input.
    if (n === null || magnitude === 0 || magnitude === Infinity) {
      omittedZeroAreaTriangles++;
      return;
    }
    const area: number = magnitude * 500000;
    // Detects overflow of this code's own area scaling, not an invalid input.
    if (area === Infinity)
      throw new Error("Generated triangle area must remain finite");
    minimumTriangleAreaMm2 = Math.min(minimumTriangleAreaMm2, area);
    indices.push(a, b, c);
    for (const index of [a, b, c]) {
      incidences[index] = incidences[index]! + 1;
      for (let axis: number = 0; axis < 3; axis++) {
        normalSums[index * 3 + axis]! += n[axis]!;
        // Detects overflow of this code's own normal sum, not an invalid
        // input, before an opposite infinity can meet it.
        if (
          AutoMovieEngineMath.overflowsBinary64(normalSums[index * 3 + axis]!)
        )
          overflowedNormalSums[index] = 1;
      }
    }
  }
  for (let r: number = 0; r < rows.length - (periodic ? 0 : 1); r++)
    for (let i: number = 0; i < us.length - 1; i++) {
      const a: number = r * us.length + i;
      const c: number = ((r + 1) % rows.length) * us.length + i;
      emit(a, a + 1, c);
      emit(a + 1, c + 1, c);
    }
  const normals: number[] = new Array<number>(positions.length);
  let unresolvedVertexNormals: number = 0;
  let isolatedVertices: number = 0;
  let overflowedNormalSumCount: number = 0;
  for (let i: number = 0; i < vertexCount; i++) {
    const n: AutoMovieVector3Tuple = clone64(
      normalSums.slice(i * 3, i * 3 + 3),
    );
    // Overflow of this code's own normal sums or norms, never an invalid
    // input, leaves such vertices a zero normal.
    const finite: boolean = overflowedNormalSums[i] === 0;
    const length: number = finite ? norm(n) : Infinity;
    const regular: boolean = length > 0 && length !== Infinity;
    if (!regular) {
      unresolvedVertexNormals++;
      if (length === Infinity) overflowedNormalSumCount++;
      if (incidences[i] === 0) isolatedVertices++;
    }
    for (let axis: number = 0; axis < 3; axis++)
      normals[i * 3 + axis] = regular ? n[axis]! / length : 0;
  }
  const mesh: IAutoMovieMesh = {
    positions,
    indices,
    normals,
    uvs: null,
    skin: null,
    physicalVertices: {
      sources: Array.from(
        { length: vertexCount },
        (_: unknown, id: number): { domain: string; id: number } => ({
          domain: input.topologyDomain,
          id,
        }),
      ),
      vertices: Array.from(
        { length: vertexCount },
        (_: unknown, i: number): number => i,
      ),
    },
  };
  if (periodic)
    boundaries.stationLast = {
      positions: boundaries.stationFirst.positions.map(clone64),
      pathPartials: boundaries.stationFirst.pathPartials.map(clone64),
      stationPartials: boundaries.stationFirst.stationPartials.map(clone64),
    };
  const value: IAutoMovieCurveGrid64.IResult = {
    mesh,
    construction: { units: "m", lines },
    boundaries,
    parameters: {
      path: us,
      station: rows.map((row: CurveGrid64Row): number => row.station),
    },
    counts: {
      paths: count,
      inputSpans: paths.reduce(
        (sum: number, path: IAutoMovieCubicBezierCurve64): number =>
          sum + path.spans.length,
        0,
      ),
      commonSpans: common.length - 1,
      evaluatedSpans,
      vertices: vertexCount,
      triangles: indices.length / 3,
      omittedZeroAreaTriangles,
      unresolvedVertexNormals,
      isolatedVertices,
      overflowedNormalSums: overflowedNormalSumCount,
      minimumTriangleAreaMm2,
    },
  };
  return { success: true, value };
}
