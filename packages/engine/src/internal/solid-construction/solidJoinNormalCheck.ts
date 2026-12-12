import type {
  AutoMovieVector3Tuple,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidJoin,
  IAutoMovieSolidRail,
} from "@automovie/interface";

import { AutoMovieEngineSolidBlend } from "../../geometry/AutoMovieEngineSolidBlend";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import type { ISolidJoinNormalCheckFailure } from "./ISolidJoinNormalCheckFailure";

/**
 * Observe the join's original consecutive-normal dot predicate at its sampled
 * columns, preserving the rail/blend reads and their evaluation order.
 * Parameter columns: Already admitted columns, in their original traversal order.
 * Parameter column: The same join's reader; each column reads its two neighbours
 * once.
 * Parameter period: Original curve-parameter turn, radians.
 * Parameter curve: Original borrowed curve; its names identify curve provenance and
 * its point count sets the neighbour step. Join's diagnostic producer already
 * owns the requested source names.
 * Parameter shares: Original fold-share count, a positive finite integer.
 * Parameter keep: Original part kept side, included only in a failed observation.
 * Parameter mode: Original rail mode, included only in a failed observation.
 * Returns: Null when every original comparison is positive; otherwise its first
 * failure with already evaluated vectors and actual source/rail addresses.
 */
export function solidJoinNormalCheck(
  columns: readonly IAutoMovieSolidJoin.IColumn[],
  column: IAutoMovieSolidJoin.IJoin["column"],
  period: number,
  curve: IAutoMovieSolidIntersection.ICurve,
  shares: number,
  keep: IAutoMovieSolidRail.Keep,
  mode: IAutoMovieSolidRail.Mode,
): ISolidJoinNormalCheckFailure | null {
  const step: number = period / (16 * curve.points.length);
  for (const c of columns) {
    const earlier: ReturnType<IAutoMovieSolidJoin.IJoin["column"]> = column(
      c.rail.curve.t - step,
    );
    if (!earlier.success)
      return {
        contract: "rails",
        detail: readGeometryFailureReason(earlier),
        findings: earlier.errors,
      };
    const later: ReturnType<IAutoMovieSolidJoin.IJoin["column"]> = column(
      c.rail.curve.t + step,
    );
    if (!later.success)
      return {
        contract: "rails",
        detail: readGeometryFailureReason(later),
        findings: later.errors,
      };
    const before: IAutoMovieSolidJoin.IColumn | null = earlier.value;
    const after: IAutoMovieSolidJoin.IColumn | null = later.value;
    if (before === null || after === null)
      return {
        contract: "rails",
        detail: `no rail beside t ${c.rail.curve.t}`,
      };
    let previous: AutoMovieVector3Tuple | null = null;
    let previousAlong: AutoMovieVector3Tuple | null = null;
    let previousFirst: AutoMovieVector3Tuple | null = null;
    for (let k: number = 0; k <= shares; k++) {
      const w: number = k / shares;
      const along: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
        AutoMovieEngineSolidBlend.jet(after.start, after.end, w).point,
        AutoMovieEngineSolidBlend.jet(before.start, before.end, w).point,
      );
      const first: AutoMovieVector3Tuple = AutoMovieEngineSolidBlend.jet(
        c.start,
        c.end,
        w,
      ).first;
      const n: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.cross(
        along,
        first,
      );
      if (previous !== null) {
        const alignment: number = AutoMovieEngineSolidVector.dot(previous, n);
        if (alignment <= 0) {
          /**
           * Encode only this failed observation's three already evaluated
           * components.
           */
          function vector(value: Readonly<AutoMovieVector3Tuple>): number[] {
            return [...value];
          }

          /**
           * Identify actual kept-rail addresses without reevaluating either
           * surface.
           */
          function rail(value: IAutoMovieSolidRail.IRail): object {
            return {
              contact: {
                t: value.curve.t,
                part: [value.curve.s, value.curve.phi],
                hostFace: value.curve.face,
                host: [value.curve.y, value.curve.theta],
                point: vector(value.curve.point),
              },
              part: {
                address: [value.s, value.phi],
                point: vector(value.partPoint),
                across: value.partAcross.slice(),
                side: value.sigma,
              },
              host: {
                face: value.hostFace,
                address: value.host.slice(),
                point: vector(value.hostPoint),
                across: value.across.slice(),
              },
            };
          }

          /**
           * A normal with its exact operands and norm.
           */
          function observation(
            share: number,
            alongVector: AutoMovieVector3Tuple,
            firstVector: AutoMovieVector3Tuple,
            normal: AutoMovieVector3Tuple,
          ): object {
            const length: number = AutoMovieEngineSolidVector.norm(normal);
            return {
              share,
              along: vector(alongVector),
              first: vector(firstVector),
              normal: vector(normal),
              norm: length,
            };
          }
          const classification: "negative-dot" | "zero-dot" =
            alignment < 0 ? "negative-dot" : "zero-dot";
          const reason: string =
            classification === "negative-dot"
              ? "reverses"
              : "has zero consecutive-normal dot";
          const detail: string = JSON.stringify({
            predicate: "dot(previous.normal,current.normal)>0",
            classification,
            dot: alignment,
            curveSources: { part: curve.part, host: curve.host },
            parameter: {
              kind: curve.parameter.kind,
              keep,
              mode,
              count: curve.points.length,
              shares,
              step,
            },
            rails: {
              before: rail(before.rail),
              current: rail(c.rail),
              after: rail(after.rail),
            },
            previous: observation(
              (k - 1) / shares,
              previousAlong!,
              previousFirst!,
              previous,
            ),
            current: observation(w, along, first, n),
          });
          return {
            contract: "unfolded blend",
            detail: `the blend's normal ${reason} at t ${c.rail.curve.t}, share ${w}; normalCheck=${detail}`,
          };
        }
      }
      previous = n;
      previousAlong = along;
      previousFirst = first;
    }
  }
  return null;
}
