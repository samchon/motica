import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionPortLoop,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidCycle } from "../../geometry/AutoMovieEngineSolidCycle";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import type { IShearConstructionPortHost } from "./IShearConstructionPortHost";
import { bendConstructionPortLoop } from "./bendConstructionPortLoop";
import { rangeConstructionPortBend } from "./rangeConstructionPortBend";

/**
 * Read a port's host in its bent loop's sheared chart
 * (`IAutoMovieConstructionPortLoop.bend`): `S'(u, v) = S(u + C(v), v)`, `C`
 * the bend in millimetres at the phase's branch nearest the loop's centre. In
 * that chart the loop is the plain ellipse of its `semi` and `shape`, so the
 * port's curve, ribbons and band read this surface unchanged. Its 2-jet is the
 * chain rule on the host's own: `S'_u = S_u`, `S'_v = C' S_u + S_v`, `S'_uu =
 * S_uu`, `S'_uv = C' S_uu + S_uv` and `S'_vv = C'^2 S_uu + 2 C' S_uv + S_vv +
 * C'' S_u`.
 *
 * @param host The port's host face.
 * @param loop The bent loop.
 * @param reach The largest share of the phase semi-axis the port reads, its
 *   shape's greatest share; a host domain shrinks by the bend's range over it.
 */
export function shearConstructionPortHost(
  host: IAutoMovieSolidSurface,
  loop: IAutoMovieConstructionPortLoop,
  reach: number,
): IShearConstructionPortHost {
  const read: (phase: number) => [number, number, number] =
    bendConstructionPortLoop(loop);
  /** Read the bend at a phase on any branch. */
  function offset(v: number): [number, number, number] {
    return read(
      AutoMovieEngineSolidCycle.shift(v, loop.centre.phase, host.period),
    );
  }
  const [low, high]: [number, number] = rangeConstructionPortBend(loop, reach);
  const surface: IAutoMovieSolidSurface = {
    name: host.name,
    orientation: host.orientation,
    ...(host.period === undefined ? {} : { period: host.period }),
    ...(host.domain === undefined
      ? {}
      : { domain: [host.domain[0] - low, host.domain[1] - high] }),
    jet: (u: number, v: number): IAutoMovieSolidSurface.IJet => {
      const [c, c1, c2]: [number, number, number] = offset(v);
      const j: IAutoMovieSolidSurface.IJet = host.jet(u + c, v);
      const vv: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.combine([
        [c1 * c1, j.uu],
        [2 * c1, j.uv],
        [1, j.vv],
        [c2, j.u],
      ]);
      return {
        p: j.p,
        u: j.u,
        v: AutoMovieEngineSolidVector.combine([
          [c1, j.u],
          [1, j.v],
        ]),
        uu: j.uu,
        uv: AutoMovieEngineSolidVector.combine([
          [c1, j.uu],
          [1, j.uv],
        ]),
        vv,
      };
    },
    point: (u: number, v: number): AutoMovieVector3Tuple => {
      const shifted: number = u + offset(v)[0];
      return host.point === undefined
        ? host.jet(shifted, v).p
        : host.point(shifted, v);
    },
  };
  return {
    surface,
    toHost: (point: readonly [number, number]): [number, number] => [
      point[0] + offset(point[1])[0],
      point[1],
    ],
    fromHost: (u: number, v: number): [number, number] => [
      u - offset(v)[0],
      v,
    ],
  };
}
