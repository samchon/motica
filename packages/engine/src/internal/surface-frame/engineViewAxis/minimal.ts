import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionOutlineParameter,
  IAutoMovieLoftSectionFrame,
  IAutoMovieNaturalCubicSpline,
  IAutoMovieViewAxis,
  IAutoMovieViewAxisJet,
} from "@automovie/interface";

import { AutoMovieEngineAxisDirection } from "../../../geometry/AutoMovieEngineAxisDirection";
import { AutoMovieEngineNaturalSpline } from "../../../geometry/AutoMovieEngineNaturalSpline";
import { AutoMovieEngineSolidVector } from "../../../geometry/AutoMovieEngineSolidVector";
import { AutoMovieEngineViewAxisJet } from "../../../geometry/AutoMovieEngineViewAxisJet";
import { projectUnitDirection } from "./projectUnitDirection";

/**
 * Curved axis through knots by natural cubic spline.
 *
 * Each plane is square to the tangent, its chart axes carried from the first
 * knot by minimal rotation: double reflection over whole `step`s from the
 * first knot's station, each step once, then one partial step to the station.
 *
 * The jet differentiates the rotation-minimizing law at the transported value:
 * with the unit tangent `t`, `u' = -(u . t') t`, so `u'' = -(u . t'') t -
 * (u . t') t'`; `v = u x t` gives `v' = u x t'` and `v'' =
 * -(u . t') (t x t') + u x t''`. The tangent's derivatives come from the
 * spline's first three derivatives `a`, `b` and `c`: `t' = (b - (b . t) t) /
 * |a|` and `t'' = (c - (c . t + b . t') t - 2 (b . t) t') / |a|`.
 */
export function minimal(
  knots: readonly IAutoMovieViewAxis.IAxisKnot[],
  u: AutoMovieVector3Tuple,
  step: number,
): IAutoMovieViewAxis.IAxis {
  const stations: number[] = knots.map(
    (k: IAutoMovieViewAxis.IAxisKnot): number => k.station,
  );
  const splines: IAutoMovieNaturalCubicSpline[] = [0, 1, 2].map(
    (c: number): IAutoMovieNaturalCubicSpline =>
      AutoMovieEngineNaturalSpline.create(
        stations,
        knots.map((k: IAutoMovieViewAxis.IAxisKnot): number => k.point[c]!),
      ),
  );
  function point(s: number): AutoMovieVector3Tuple {
    return splines.map((p: IAutoMovieNaturalCubicSpline): number =>
      AutoMovieEngineNaturalSpline.evaluate(p, s),
    ) as AutoMovieVector3Tuple;
  }
  function tangent(s: number): AutoMovieVector3Tuple {
    return AutoMovieEngineAxisDirection.unit(
      splines.map(
        (p: IAutoMovieNaturalCubicSpline): number =>
          AutoMovieEngineNaturalSpline.derivative(p, s)[0],
      ) as AutoMovieVector3Tuple,
    );
  }

  // The frame at the first knot: u square to the tangent there.
  const s0: number = stations[0]!;
  const t0: AutoMovieVector3Tuple = tangent(s0);
  const u0: AutoMovieVector3Tuple = projectUnitDirection(u, t0);

  // Double reflection from (s, r) to s + h: reflect by the chord, then by
  // the difference of the reflected tangent and the new one.
  function reflect(
    s: number,
    r: AutoMovieVector3Tuple,
    h: number,
  ): AutoMovieVector3Tuple {
    const x0: AutoMovieVector3Tuple = point(s);
    const x1: AutoMovieVector3Tuple = point(s + h);
    const t: AutoMovieVector3Tuple = tangent(s);
    const t1: AutoMovieVector3Tuple = tangent(s + h);
    const v1: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(x1, x0);
    const c1: number = AutoMovieEngineSolidVector.dot(v1, v1);
    if (c1 === 0 && v1.every((value: number): boolean => value === 0)) return r;
    const rL: AutoMovieVector3Tuple = AutoMovieEngineAxisDirection.reflect(
      r,
      v1,
      c1,
    );
    const tL: AutoMovieVector3Tuple = AutoMovieEngineAxisDirection.reflect(
      t,
      v1,
      c1,
    );
    const v2: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(t1, tL);
    const c2: number = AutoMovieEngineSolidVector.dot(v2, v2);
    return AutoMovieEngineAxisDirection.reflect(rL, v2, c2);
  }

  // Carry through the finite spline once. Its straight extensions keep the
  // endpoint frames, even when the last station lies between whole steps.
  const end: number = stations.at(-1)!;
  const count: number = Math.floor((end - s0) / step);
  const nodes: AutoMovieVector3Tuple[] = [u0];
  for (let i: number = 0; i < count; ++i)
    nodes.push(reflect(s0 + i * step, nodes[i]!, step));

  function inside(station: number): AutoMovieVector3Tuple {
    const k: number = Math.floor((station - s0) / step);
    const start: number = s0 + k * step;
    return station === start
      ? nodes[k]!
      : reflect(start, nodes[k]!, station - start);
  }
  const last: AutoMovieVector3Tuple = inside(end);

  function at(station: number): IAutoMovieLoftSectionFrame {
    const r: AutoMovieVector3Tuple =
      station <= s0 ? u0 : station >= end ? last : inside(station);
    const t: AutoMovieVector3Tuple = tangent(station);
    const ru: AutoMovieVector3Tuple = projectUnitDirection(r, t);
    return {
      origin: point(station),
      u: ru,
      v: AutoMovieEngineSolidVector.cross(ru, t),
    };
  }

  function jet(
    station: number,
    parameter?: IAutoMovieConstructionOutlineParameter,
  ): IAutoMovieViewAxisJet.IJet | null {
    const value: IAutoMovieLoftSectionFrame = at(station);
    const reads: [number, number, number][] = splines.map(
      (p: IAutoMovieNaturalCubicSpline): [number, number, number] =>
        AutoMovieEngineNaturalSpline.read(p, station),
    );
    const a: AutoMovieVector3Tuple = [reads[0]![1], reads[1]![1], reads[2]![1]];
    const b: AutoMovieVector3Tuple = [reads[0]![2], reads[1]![2], reads[2]![2]];
    const c: AutoMovieVector3Tuple = splines.map(
      (p: IAutoMovieNaturalCubicSpline): number =>
        AutoMovieEngineNaturalSpline.jerk(p, station),
    ) as AutoMovieVector3Tuple;
    const speed: number = AutoMovieEngineSolidVector.norm(a);
    if (!(speed > 0) || speed === Infinity) return null;
    const { scale, sub, add, dot, cross } = AutoMovieEngineSolidVector;
    const t: AutoMovieVector3Tuple = scale(a, 1 / speed);
    const bt: number = dot(b, t);
    const t1: AutoMovieVector3Tuple = scale(sub(b, scale(t, bt)), 1 / speed);
    const t2: AutoMovieVector3Tuple = scale(
      sub(sub(c, scale(t, dot(c, t) + dot(b, t1))), scale(t1, 2 * bt)),
      1 / speed,
    );
    const u: AutoMovieVector3Tuple = value.u as AutoMovieVector3Tuple;
    const ut1: number = dot(u, t1);
    const ut2: number = dot(u, t2);
    return AutoMovieEngineViewAxisJet.parameter(
      {
        value,
        first: { origin: a, u: scale(t, -ut1), v: cross(u, t1) },
        second: {
          origin: b,
          u: sub(scale(t, -ut2), scale(t1, ut1)),
          v: add(scale(cross(t, t1), -ut1), cross(u, t2)),
        },
      },
      parameter,
      station,
    );
  }
  return { at, jet };
}
