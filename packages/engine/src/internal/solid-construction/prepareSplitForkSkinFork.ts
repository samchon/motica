import type {
  IAutoMovieConstructionSplitSeam,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector as V } from "../../geometry/AutoMovieEngineSolidVector";
import type { IPrepareSplitForkSkinFork } from "./IPrepareSplitForkSkinFork";
import type { IPrepareSplitForkSkinReading } from "./IPrepareSplitForkSkinReading";
import type { PrepareSplitForkSkinJet } from "./PrepareSplitForkSkinJet";
import type { PrepareSplitForkSkinPair } from "./PrepareSplitForkSkinPair";
import type { PrepareSplitForkSkinVec } from "./PrepareSplitForkSkinVec";
import { prepareSplitForkSkinExtend } from "./prepareSplitForkSkinExtend";
import { prepareSplitForkSkinInvalid } from "./prepareSplitForkSkinInvalid";

export function prepareSplitForkSkinFork(
  host: IAutoMovieSolidSurface,
  station: number,
  inward: 1 | -1,
  phase: number,
  seam: IAutoMovieConstructionSplitSeam.ISeam,
  first: boolean,
  radius: number,
): IAutoMovieResult<IPrepareSplitForkSkinFork, IAutoMovieGeometryError, null> {
  const sampled = host.jet(station, phase);
  if (!sampled.success) return sampled;
  const root = sampled.value;
  const transverse = V.unit(V.cross(root.u, root.v));
  if (transverse === null) return prepareSplitForkSkinInvalid("is singular at the edge");
  const normal: PrepareSplitForkSkinVec = transverse;
  const x = V.unit(root.v);
  if (x === null) return prepareSplitForkSkinInvalid("has no tangent at the edge");
  const y: PrepareSplitForkSkinVec = V.cross(normal, x);
  const plane = (p: PrepareSplitForkSkinVec): PrepareSplitForkSkinPair => [
    V.dot(x, p),
    V.dot(y, p),
  ];

  function read(target: PrepareSplitForkSkinJet, exactPhase?: number): ReturnType<IPrepareSplitForkSkinFork["read"]> {
    let s: number = 0;
    let c: number = exactPhase ?? phase;
    const initial = exactPhase === undefined ? sampled : host.jet(station, c);
    if (!initial.success) return initial;
    let base: PrepareSplitForkSkinJet = initial.value;
    if (exactPhase === undefined) {
      for (let i: number = 0; i < 20; ++i) {
        const offset: PrepareSplitForkSkinVec = V.sub(target.p, base.p);
        const gap: number = Math.hypot(...plane(offset));
        if (gap <= 1e-10) break;
        const projection = project(base, offset);
        if (!projection.success) return projection;
        const [ds, dc] = projection.value;
        let share: number = Math.min(
          1,
          (0.2 * radius) / Math.abs(ds),
          0.015 / Math.abs(dc),
        );
        for (let k: number = 0; k < 10; ++k) {
          const ns: number = s + share * ds;
          const nc: number = c + share * dc;
          const trial = prepareSplitForkSkinExtend(
            host,
            station,
            inward,
            ns,
            nc,
          );
          if (!trial.success) return trial;
          const next = trial.value;
          if (Math.hypot(...plane(V.sub(target.p, next.p))) < gap) {
            s = ns;
            c = nc;
            base = next;
            break;
          }
          share /= 2;
        }
      }
      if (Math.hypot(...plane(V.sub(target.p, base.p))) > 1e-7)
        return prepareSplitForkSkinInvalid("does not cover the requested band point");
    }
    const firstAlong = project(base, target.u);
    if (!firstAlong.success) return firstAlong;
    const firstAround = project(base, target.v);
    if (!firstAround.success) return firstAround;
    const U = firstAlong.value;
    const C = firstAround.value;
    const advance = ([a, b]: PrepareSplitForkSkinPair): PrepareSplitForkSkinVec =>
      V.combine([
        [a, base.u],
        [b, base.v],
      ]);
    function second(direction: PrepareSplitForkSkinVec, a: PrepareSplitForkSkinPair, b: PrepareSplitForkSkinPair): ReturnType<typeof project> {
      const bend: PrepareSplitForkSkinVec = V.combine([
        [a[0] * b[0], base.uu],
        [a[0] * b[1] + a[1] * b[0], base.uv],
        [a[1] * b[1], base.vv],
      ]);
      const remain: PrepareSplitForkSkinVec = V.sub(direction, bend);
      const projected = project(base, remain);
      if (!projected.success) return projected;
      const q = projected.value;
      const value: PrepareSplitForkSkinPair = [q[0], V.dot(normal, V.sub(advance(q), remain))];
      return { ...projected, value };
    }
    const along = second(target.uu, U, U);
    if (!along.success) return along;
    const mixed = second(target.uv, U, C);
    if (!mixed.success) return mixed;
    const around = second(target.vv, C, C);
    if (!around.success) return around;
    const [suu, duu] = along.value;
    const [suv, duv] = mixed.value;
    const [svv, dvv] = around.value;
    return { success: true, value: {
      station: [s, U[0], C[0], suu, suv, svv],
      distance: [
        V.dot(normal, V.sub(base.p, target.p)),
        V.dot(normal, V.sub(advance(U), target.u)),
        V.dot(normal, V.sub(advance(C), target.v)),
        duu,
        duv,
        dvv,
      ],
    } };
  }

  function project(base: PrepareSplitForkSkinJet, value: PrepareSplitForkSkinVec): IAutoMovieResult<PrepareSplitForkSkinPair, IAutoMovieGeometryError, null> {
    const a: PrepareSplitForkSkinPair = plane(base.u);
    const b: PrepareSplitForkSkinPair = plane(base.v);
    const valueOnPlane = V.solve2(a[0], b[0], a[1], b[1], plane(value));
    return valueOnPlane === null
      ? prepareSplitForkSkinInvalid("turns away from its fork's tangent plane")
      : { success: true, value: valueOnPlane };
  }

  function seamDistance(s: number): ReturnType<IPrepareSplitForkSkinFork["seamDistance"]> {
    if (inward * s >= -1e-10) return { success: true, value: { value: 0, first: 0, second: 0 } };
    const direction: number = first ? 1 : -1;
    let lo: number = 0;
    let hi: number = (2 * radius) / seam.length;
    let t: number = hi / 2;
    for (let i: number = 0; i < 24; ++i) {
      const point: IAutoMovieConstructionSplitSeam.IPoint = seam.at(
        first ? t : 1 - t,
      );
      const zero: PrepareSplitForkSkinVec = [0, 0, 0];
      const evaluated = read({
        p: point.point,
        u: zero,
        v: V.scale(point.tangent, direction * seam.length),
        uu: zero,
        uv: zero,
        vv: V.scale(point.bend, seam.length * seam.length),
      });
      if (!evaluated.success) return evaluated;
      const { station: q, distance: h }: IPrepareSplitForkSkinReading = evaluated.value;
      const error: number = q[0] - s;
      if (Math.abs(error) <= 1e-9 && q[2] !== 0) {
        const first: number = h[2] / q[2];
        return { ...evaluated, value: { value: h[0], first, second: (h[5] - first * q[5]) / (q[2] * q[2]) } };
      }
      if (inward * error > 0) lo = t;
      else hi = t;
      const next: number = t - error / q[2];
      t = next > lo && next < hi ? next : (lo + hi) / 2;
    }
    return prepareSplitForkSkinInvalid(
      "does not meet the profiled seam at the projected station",
    );
  }

  return { success: true, value: { origin: root.p, normal, plane, read, seamDistance } };
}
