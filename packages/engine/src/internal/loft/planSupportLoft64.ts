import type {
  IAutoMovieConvexSupportLoft,
  IAutoMovieConvexSupportLoftPlane,
  IAutoMovieCreateSupportSectionQuery,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSupportSectionVertex,
} from "@automovie/interface";

import { AutoMovieEngineBernsteinAlgebra64 } from "../../geometry/AutoMovieEngineBernsteinAlgebra64";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { createSupportSectionQuery } from "../support-section/createSupportSectionQuery";
import { rootsCubicBernstein64 } from "../curve/engineCurve/rootsCubicBernstein64";
import { determinantMatrix3 } from "../matrix/matrixDifferentials/determinantMatrix3";
import type {
  IAutoMovieSupportLoftCurve64,
  IAutoMovieSupportLoftPlan64,
  IAutoMovieSupportLoftSpanPlan64,
  IAutoMovieSupportLoftStation64,
} from "./IAutoMovieSupportLoftPlan64";
import type { ISupportLoftEvent } from "./ISupportLoftEvent";

/**
 * Plan plane-pair boundary curves and feasible incidence events.
 *
 * Three support planes meet where a scalar cubic slack vanishes. Isolated roots
 * come from the binary64 cubic solver and are not certified. The determinant's
 * exact-sign fallback separates continuous zero incidence from a small
 * coefficient. Near events share one phase only when every plane equation holds
 * there within the same relative bound; otherwise planning refuses.
 */
export function planSupportLoft64(
  loft: IAutoMovieConvexSupportLoft,
  minimumDirectionSine: number,
  tolerance: number,
  maxEvents: number,
  maxCells: number,
): IAutoMovieResult<
  IAutoMovieSupportLoftPlan64,
  IAutoMovieGeometryError,
  IAutoMovieSupportLoftPlan64 | null
> {
  const normals: readonly (readonly [number, number])[] = loft.planes.map(
    (plane: IAutoMovieConvexSupportLoftPlane): [number, number] => plane.normal,
  );
  const plan: IAutoMovieSupportLoftPlan64 = {
    normals,
    spans: [],
    events: 0,
    tolerance,
  };
  const query: IAutoMovieCreateSupportSectionQuery.Query =
    createSupportSectionQuery({
      normals,
      minimumDirectionSine,
    });
  let cells: number = 0;
  function prefix(
    failure: IAutoMovieResult.IFailure<null, IAutoMovieGeometryError>,
  ): IAutoMovieResult.IFailure<IAutoMovieSupportLoftPlan64 | null, IAutoMovieGeometryError> {
    return { ...failure, value: plan.spans.length === 0 ? null : plan };
  }
  for (const [spanIndex, field] of loft.spans.entries()) {
    let spanEvents: number = 0;
    const span: IAutoMovieSupportLoftSpanPlan64 = {
      field,
      curves: new Map(),
      stations: [
        { phase: 0, triples: [] },
        { phase: 1, triples: [] },
      ],
      continuities: [],
      intervals: [],
    };
    const scale: number = Math.max(...field.offsets.flat().map(Math.abs));
    function section(phase: number): ReturnType<typeof query> {
      const sampled = query(
        field.offsets.map((q: number[]): number => AutoMovieEngineBernsteinAlgebra64.scalar(q, phase)),
      );
      if (sampled.success) return sampled;
      return {
        ...sampled,
        errors: sampled.errors.map((finding) => ({
          ...finding,
          path: `$input.loft.spans[${spanIndex}].offsets`,
          reason: `${finding.reason} (support span ${spanIndex}, phase ${phase})`,
        })),
      };
    }
    function fail(
      reason: string,
      value: unknown,
      path: string = `$input.loft.spans[${spanIndex}]`,
    ): IAutoMovieResult.IFailure<IAutoMovieSupportLoftPlan64 | null, IAutoMovieGeometryError> {
      return prefix(refuseGeometry("surface", reason, {
        path,
        value,
      }));
    }
    for (const phase of [0, 1]) {
      const end = section(phase);
      if (!end.success) return prefix(end);
    }
    for (let i: number = 0; i < normals.length; i++)
      for (let j: number = i + 1; j < normals.length; j++) {
        const a: readonly [number, number] = normals[i];
        const b: readonly [number, number] = normals[j];
        const determinant: number = determinantMatrix3([
          a[0],
          a[1],
          0,
          b[0],
          b[1],
          0,
          0,
          0,
          1,
        ]);
        if (Math.abs(determinant) < minimumDirectionSine) continue;
        const x: number[] = [],
          z: number[] = [];
        for (let q: number = 0; q < 4; q++) {
          x.push(
            (field.offsets[i][q] * b[1] - a[1] * field.offsets[j][q]) /
              determinant,
          );
          z.push(
            (a[0] * field.offsets[j][q] - field.offsets[i][q] * b[0]) /
              determinant,
          );
        }
        span.curves.set(`${i}:${j}`, { pair: [i, j], determinant, x, z });
      }
    const excluded: Set<string> = new Set();
    for (const [key, curve] of span.curves) {
      const i: number = curve.pair[0],
        j: number = curve.pair[1];
      for (let k: number = 0; k < normals.length; k++) {
        if (k === i || k === j) continue;
        let separated: boolean = true;
        for (let q: number = 0; q < 4; q++) {
          const slack: number =
            normals[k][0] * curve.x[q] +
            normals[k][1] * curve.z[q] -
            field.offsets[k][q];
          const allowance: number =
            (512 *
              Number.EPSILON *
              Math.max(scale, Math.abs(curve.x[q]), Math.abs(curve.z[q]))) /
            curve.determinant ** 2;
          if (slack <= allowance) {
            separated = false;
            break;
          }
        }
        if (!separated) continue;
        // Positive Bernstein slack controls exclude the whole cubic interval,
        // not merely its ends. Exact determinant signs confirm the original
        // field, independently of the rounded pair-curve coefficient screen.
        for (let q: number = 0; q < 4; q++)
          if (
            -Math.sign(curve.determinant) *
              determinantMatrix3([
                normals[i][0],
                normals[i][1],
                field.offsets[i][q],
                normals[j][0],
                normals[j][1],
                field.offsets[j][q],
                normals[k][0],
                normals[k][1],
                field.offsets[k][q],
              ]) <=
            0
          ) {
            separated = false;
            break;
          }
        if (separated) {
          excluded.add(key);
          break;
        }
      }
    }
    function feasible(
      pair: string,
      phase: number,
      triple: readonly number[],
    ): boolean {
      const curve: IAutoMovieSupportLoftCurve64 = span.curves.get(pair)!;
      const x: number = AutoMovieEngineBernsteinAlgebra64.scalar(
        curve.x,
        phase,
      ),
        z: number = AutoMovieEngineBernsteinAlgebra64.scalar(curve.z, phase);
      const epsilon: number =
        512 * Number.EPSILON * Math.max(scale, Math.abs(x), Math.abs(z));
      return normals.every(
        (normal: readonly [number, number], k: number): boolean => {
          const slack: number =
            normal[0] * x + normal[1] * z - AutoMovieEngineBernsteinAlgebra64.scalar(field.offsets[k], phase);
          return triple.includes(k)
            ? Math.abs(slack) <= epsilon
            : slack <= epsilon;
        },
      );
    }
    const events: ISupportLoftEvent[] = [];
    for (let i: number = 0; i < normals.length; i++)
      for (let j: number = i + 1; j < normals.length; j++)
        for (let k: number = j + 1; k < normals.length; k++) {
          const keys: string[] = [`${i}:${j}`, `${i}:${k}`, `${j}:${k}`];
          if (keys.some((key: string): boolean => excluded.has(key))) continue;
          const pair: string | undefined = keys.find((key: string): boolean =>
            span.curves.has(key),
          );
          if (pair === undefined) continue;
          const slack: number[] = [0, 1, 2, 3].map((q: number): number =>
            determinantMatrix3([
              normals[i][0],
              normals[i][1],
              field.offsets[i][q],
              normals[j][0],
              normals[j][1],
              field.offsets[j][q],
              normals[k][0],
              normals[k][1],
              field.offsets[k][q],
            ]),
          );
          const magnitude: number = Math.max(...slack.map(Math.abs));
          if (magnitude === 0) {
            span.continuities.push([i, j, k]);
            continue;
          }
          for (const phase of rootsCubicBernstein64(
            slack.map((value: number): number => value / magnitude),
          ))
            if (feasible(pair, phase, [i, j, k]))
              events.push({ phase, triple: [i, j, k], pair });
        }
    events.sort(
      (a: ISupportLoftEvent, b: ISupportLoftEvent): number => a.phase - b.phase,
    );
    for (const event of events) {
      const station: IAutoMovieSupportLoftStation64 | undefined =
        span.stations.find(
          (candidate: IAutoMovieSupportLoftStation64): boolean =>
            Math.abs(candidate.phase - event.phase) < 1e-10,
        );
      if (station) {
        if (!feasible(event.pair, station.phase, event.triple))
          return fail(
            "unresolved-support-events: distinct close events cannot share a chart station",
            event.phase,
          );
        station.triples.push(event.triple);
      } else {
        if (plan.events + ++spanEvents > maxEvents)
          return fail(
            "support-event-budget-exhausted: the next event exceeds the station budget",
            { maximum: maxEvents, required: plan.events + spanEvents },
            "$input.maxEvents",
          );
        span.stations.push({ phase: event.phase, triples: [event.triple] });
      }
    }
    span.stations.sort(
      (
        a: IAutoMovieSupportLoftStation64,
        b: IAutoMovieSupportLoftStation64,
      ): number => a.phase - b.phase,
    );
    for (
      let interval: number = 1;
      interval < span.stations.length;
      interval++
    ) {
      const before: number = span.stations[interval - 1].phase;
      const after: number = span.stations[interval].phase;
      // Endpoints were admitted before planning. Each interior event is the
      // start of exactly one interval and still needs its own admission: an
      // isolated weak pair may be feasible only at that event station.
      if (before !== 0) {
        const event = section(before);
        if (!event.success) {
          return prefix({
            ...event,
            errors: event.errors.map((finding) => finding.reason.startsWith("unsupported-support-section:")
              ? { ...finding, reason: `unsupported-support-collapse: event section has no positive area. ${finding.reason}` }
              : finding),
          });
        }
      }
      const middle: number = before + (after - before) / 2;
      const physicalBefore: number =
        field.interval.lowerY +
        before * (field.interval.upperY - field.interval.lowerY);
      const physicalMiddle: number =
        field.interval.lowerY +
        middle * (field.interval.upperY - field.interval.lowerY);
      const physicalAfter: number =
        field.interval.lowerY +
        after * (field.interval.upperY - field.interval.lowerY);
      if (
        before >= middle ||
        middle >= after ||
        physicalBefore >= physicalMiddle ||
        physicalMiddle >= physicalAfter
      )
        return fail(
          "unresolved-support-events: interval midpoint is unrepresentable",
          middle,
        );
      const sampled = section(middle);
      if (!sampled.success) return prefix(sampled);
      const polygon = sampled.value;
      const pairs: string[] = polygon.map(
        (vertex: IAutoMovieSupportSectionVertex): string =>
          vertex.pair.join(":"),
      );
      const faces: number[] = [];
      for (const [i, vertex] of polygon.entries()) {
        const next = polygon[(i + 1) % polygon.length]!;
        const face = vertex.tight.find((p: number): boolean => next.tight.includes(p));
        if (face === undefined)
          return fail("unsupported-support-incidence: polygon neighbours have no shared plane", i);
        faces.push(face);
      }
      let acceleration: number = 0;
      for (const key of pairs) {
        const curve: IAutoMovieSupportLoftCurve64 = span.curves.get(key)!;
        for (let end: number = 0; end < 2; end++)
          acceleration = Math.max(
            acceleration,
            6 *
              Math.hypot(
                curve.x[end + 2] - 2 * curve.x[end + 1] + curve.x[end],
                curve.z[end + 2] - 2 * curve.z[end + 1] + curve.z[end],
              ),
          );
      }
      const segments: number = Math.max(
        1,
        Math.ceil((after - before) * Math.sqrt(acceleration / (8 * tolerance))),
      );
      cells += pairs.length * segments;
      if (cells > maxCells)
        return fail("support-cell-budget-exhausted: the next interval exceeds the cell budget",
          { maximum: maxCells, required: cells },
          "$input.maxCells",
        );
      span.intervals.push({
        before: interval - 1,
        after: interval,
        pairs,
        faces,
        segments,
      });
    }
    plan.spans.push(span);
    plan.events += spanEvents;
  }
  return { success: true, value: plan };
}
