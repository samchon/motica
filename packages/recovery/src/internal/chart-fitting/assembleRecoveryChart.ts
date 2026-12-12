import { AutoMovieEngineBernsteinSubdivision64 } from "@automovie/engine";
import type {
  AutoMovieCubicBezierControls3,
  AutoMovieVector3Tuple,
  IAutoMovieRecoveryChartAssembly,
  IAutoMovieRecoveryChartLeafAssembly,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import { assembleRecoveryChartLeaf } from "./assembleRecoveryChartLeaf";

/**
 * Assemble fitted chart coefficients through the declared shared boundary
 * registry.
 */
export function assembleRecoveryChart(
  charts: IAutoMovieRecoveryChartAssembly.ICharts,
): IAutoMovieResult<IAutoMovieRecoveryChartAssembly.IResult, IAutoMovieRecoveryError.IAdmission, null> {
  if (
    charts.length &&
    charts.every(
      (chart: (typeof charts)[number]): boolean =>
        chart.leafLayout !== undefined,
    )
  )
    return assembleRecoveryChartLeaf(
      charts.map(
        (
          chart: (typeof charts)[number],
        ): IAutoMovieRecoveryChartLeafAssembly.ICharts[number] => ({
          ...chart,
          leafLayout: chart.leafLayout!,
        }),
      ),
    );
  const controlsMm: Readonly<AutoMovieVector3Tuple>[] = [],
    patches: IRecoveryChartAssemblyPatch[] = [],
    diagnostics: string[] = [];
  const ids: Map<string, number> = new Map(),
    spans: Map<string, IRecoveryChartAssemblySpansEntry> = new Map(),
    boundaryUses: Map<string, number> = new Map(),
    endpoints: Map<string, Readonly<AutoMovieVector3Tuple>> = new Map();
  let maximumCanonicalRestrictionDifferenceMm: number = 0;
  function refuse(
    path: string,
    value: unknown,
    reason: string,
  ): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      path,
      value,
      "A complete fitted tensor chart with consistent shared coefficient authorities.",
      reason,
      "Correct the fitted chart or register compatible oriented boundary intervals.",
    );
  }
  function install(
    path: string,
    key: string,
    point: Readonly<AutoMovieVector3Tuple>,
  ): number | IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    const existing: number | undefined = ids.get(key);
    if (existing !== undefined) {
      const old: Readonly<AutoMovieVector3Tuple> = controlsMm[existing]!;
      if (old.some((x: number, k: number): boolean => x !== point[k]))
        return refuse(
          path,
          { key, retained: old, proposed: point },
          "One declared canonical coefficient has conflicting values",
        );
      return existing;
    }
    const id: number = controlsMm.length;
    controlsMm.push(point);
    ids.set(key, id);
    return id;
  }
  for (const [chartIndex, chart] of charts.entries()) {
    const chartPath: string = `$input.charts[${chartIndex}]`;
    const nu: number = chart.partition.u.length - 1,
      nv: number = chart.partition.v.length - 1,
      stride: number = 3 * nu + 1,
      local: number[] = new Array<number>(chart.controlsMm.length).fill(-1);
    if (
      chart.boundaries.length !== 4 ||
      chart.controlsMm.length !== stride * (3 * nv + 1)
    )
      return refuse(
        chartPath,
        { name: chart.name, boundaries: chart.boundaries.length, controls: chart.controlsMm.length },
        "A fitted tensor chart and four complete boundary authorities are required",
      );
    for (let side: number = 0; side < 4; side++) {
      const boundaryPath: string = `${chartPath}.boundaries[${side}]`;
      const binding: (typeof chart.boundaries)[number] =
          chart.boundaries[side]!,
        knots: readonly number[] =
          side === 0 || side === 2 ? chart.partition.u : chart.partition.v,
        bindingKnots: readonly number[] = binding.knots,
        canonicalKnots: readonly number[] = binding.canonicalKnots;
      const ownKnotIndex: Map<number, number> = new Map();
      for (let i: number = 0; i < bindingKnots.length; ++i)
        if (!ownKnotIndex.has(bindingKnots[i]!))
          ownKnotIndex.set(bindingKnots[i]!, i);
      const canonicalKnotIndex: Map<number, number> = new Map();
      for (let i: number = 0; i < canonicalKnots.length; ++i)
        if (!canonicalKnotIndex.has(canonicalKnots[i]!))
          canonicalKnotIndex.set(canonicalKnots[i]!, i);
      function locateCanonicalSpan(parameter: number): number {
        if (parameter === 1) return canonicalKnots.length - 2;
        let low: number = 1;
        let high: number = canonicalKnots.length;
        while (low < high) {
          const mid: number = (low + high) >>> 1;
          if (parameter < canonicalKnots[mid]!) high = mid;
          else low = mid + 1;
        }
        return low - 1;
      }
      function canonicalParameter(value: number): number {
        const own: number | undefined = ownKnotIndex.get(value);
        return own === undefined
          ? binding.reversed
            ? 1 - value
            : value
          : canonicalKnots[
              binding.reversed ? bindingKnots.length - 1 - own : own
            ]!;
      }
      function endpoint(parameter: number): Readonly<AutoMovieVector3Tuple> {
        const key: string = `${binding.id}.at.${parameter}`,
          previous: Readonly<AutoMovieVector3Tuple> | undefined =
            endpoints.get(key);
        if (previous) return previous;
        const knot: number | undefined = canonicalKnotIndex.get(parameter),
          which: number = locateCanonicalSpan(parameter);
        const original: AutoMovieCubicBezierControls3 =
            binding.canonicalCurve.spans[which]!,
          localParameter: number =
            (parameter - canonicalKnots[which]!) /
            (canonicalKnots[which + 1]! - canonicalKnots[which]!);
        const point: Readonly<AutoMovieVector3Tuple> =
          knot !== undefined
            ? parameter === 1
              ? original[3]
              : original[0]
            : AutoMovieEngineBernsteinSubdivision64.split(
                original.map(
                  (
                    p: Readonly<AutoMovieVector3Tuple>,
                  ): [number, number, number] => [p[0], p[1], p[2]],
                ),
                localParameter,
              )[0][3]!;
        endpoints.set(key, point);
        return point;
      }
      boundaryUses.set(binding.id, (boundaryUses.get(binding.id) ?? 0) + 1);
      for (let interval: number = 0; interval + 1 < knots.length; interval++) {
        const a: number = canonicalParameter(
          knots[binding.reversed ? interval + 1 : interval]!,
        ),
          b: number = canonicalParameter(
            knots[binding.reversed ? interval : interval + 1]!,
          ),
          key: string = `${binding.id}:${a}:${b}`;
        let span: IRecoveryChartAssemblySpan | undefined = spans.get(key);
        if (!span) {
          const which: number = locateCanonicalSpan(a);
          const start: number = canonicalKnots[which]!,
            end: number = canonicalKnots[which + 1]!;
          if (!(a >= start && b <= end && b > a))
            return refuse(
              boundaryPath,
              { id: binding.id, interval, start: a, end: b },
              "A canonical boundary interval crosses an unregistered coefficient knot",
            );
          const source: AutoMovieCubicBezierControls3 | undefined = binding.canonicalCurve.spans[which];
          if (!source)
            return refuse(boundaryPath, { id: binding.id, interval, span: which }, "A canonical boundary interval addresses a missing cubic span");
          const restricted: AutoMovieVector3Tuple[] =
            AutoMovieEngineBernsteinSubdivision64.restrict(
              source.map(
                (
                  point: Readonly<AutoMovieVector3Tuple>,
                ): [number, number, number] => [point[0], point[1], point[2]],
              ),
              (a - start) / (end - start),
              (b - start) / (end - start),
            );

          // Restricting a cubic span keeps its four controls.
          const raw: AutoMovieCubicBezierControls3 = [
            restricted[0]!,
            restricted[1]!,
            restricted[2]!,
            restricted[3]!,
          ];
          const net: AutoMovieCubicBezierControls3 = [
            endpoint(a),
            raw[1],
            raw[2],
            endpoint(b),
          ];
          span = { net, uses: 0, boundary: binding.id };
          spans.set(key, span);
        }
        span.uses++;
        for (let k: number = 0; k < 4; k++) {
          const canonical: number = binding.reversed ? 3 - k : k,
            point: Readonly<AutoMovieVector3Tuple> = span.net[canonical]!,
            at: number =
              side === 0
                ? 3 * interval + k
                : side === 2
                  ? 3 * nv * stride + 3 * interval + k
                  : side === 1
                    ? (3 * interval + k) * stride + 3 * nu
                    : (3 * interval + k) * stride;
          const parameter: number = canonical === 0 ? a : b;
          const corner: string | undefined =
            k === 0 && interval === 0
              ? binding.corners[0]
              : k === 3 && interval + 2 === knots.length
                ? binding.corners[1]
                : undefined;
          const controlKey: string =
            corner ??
            (canonical === 0 || canonical === 3
              ? `${binding.id}.at.${parameter}`
              : `${key}.handle.${canonical}`);
          const old: Readonly<AutoMovieVector3Tuple> = chart.controlsMm[at]!;
          maximumCanonicalRestrictionDifferenceMm = Math.max(
            maximumCanonicalRestrictionDifferenceMm,
            Math.hypot(old[0] - point[0], old[1] - point[1], old[2] - point[2]),
          );
          const installed: ReturnType<typeof install> = install(boundaryPath, controlKey, point);
          if (typeof installed !== "number") return installed;
          local[at] = installed;
        }
      }
    }
    for (const [patchIndex, patch] of chart.patches.entries()) {
      const path: string = `${chartPath}.patches[${patchIndex}].controlIds`;
      const controlIds: number[] = [];
      for (const [index, id] of patch.controlIds.entries()) {
        if (!Number.isSafeInteger(id) || id < 0 || id >= local.length)
          return refuse(`${path}[${index}]`, id, "A tensor patch addresses an unknown fitted coefficient");
        if (local[id]! < 0) {
          const installed: ReturnType<typeof install> = install(
            `${path}[${index}]`,
            `${chart.name}.interior.${id}`,
            chart.controlsMm[id]!,
          );
          if (typeof installed !== "number") return installed;
          local[id] = installed;
        }
        controlIds.push(local[id]!);
      }
      patches.push({ id: patch.id, controlIds });
    }
  }
  let sharedBoundarySpans: number = 0;
  let unmatchedBoundarySpans: number = 0;
  for (const span of spans.values()) {
    if (span.uses > 1) ++sharedBoundarySpans;
    else if (span.uses === 1 && boundaryUses.get(span.boundary)! > 1)
      ++unmatchedBoundarySpans;
  }
  if (unmatchedBoundarySpans)
    diagnostics.push(
      `${unmatchedBoundarySpans} shared analytic boundary spans have unmatched tessellation partitions; coarse/fine edge samples remain unqualified`,
    );
  if (maximumCanonicalRestrictionDifferenceMm > 0)
    diagnostics.push(
      `Canonical boundary restriction changes fitted tensor boundary controls by at most ${maximumCanonicalRestrictionDifferenceMm} mm; add this binary64 estimate to reported observation residuals`,
    );
  const value: IAutoMovieRecoveryChartAssembly.IResult = {
    controlsMm,
    patches,
    diagnostics,
    maximumCanonicalRestrictionDifferenceMm,
    sharedBoundarySpans,
    unmatchedBoundarySpans,
  };
  return { success: true, value };
}

interface IRecoveryChartAssemblyPatch {
  id: string;
  controlIds: number[];
}

interface IRecoveryChartAssemblySpansEntry {
  net: AutoMovieCubicBezierControls3;
  uses: number;
  boundary: string;
}

interface IRecoveryChartAssemblySpan {
  net: AutoMovieCubicBezierControls3;
  uses: number;
  boundary: string;
}
