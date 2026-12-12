import type { IAutoMovieConstructionBandEdge, IAutoMovieSolidSurface } from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import type { ConstructionSplitEdgeVec3 } from "./ConstructionSplitEdgeVec3";

export function carrySurfaceConstructionSplitEdge(
  strip: IAutoMovieSolidSurface,
  length: number,
  edge: IAutoMovieConstructionBandEdge.Loop,
  start?: IAutoMovieConstructionBandEdge.Loop,
): IAutoMovieSolidSurface {
  return {
    name: strip.name,
    orientation: strip.orientation,
    ...(strip.period === undefined ? {} : { period: strip.period }),
    ...(strip.domain === undefined ? {} : { domain: strip.domain }),
    jet(u: number, c: number): ReturnType<IAutoMovieSolidSurface["jet"]> {
      const read = strip.jet(u, c);
      if (!read.success) return read;
      const base: IAutoMovieSolidSurface.IJet = read.value;
      const s: number = u / length;
      const V: number = s * s * s * (10 - 15 * s + 6 * s * s);
      const V1: number = (30 * s * s * (1 - s) * (1 - s)) / length;
      const V2: number = (60 * s * (1 - s) * (1 - 2 * s)) / (length * length);
      const zero: ConstructionSplitEdgeVec3 = [0, 0, 0];

      // Each edge's displacement onto its owner's curve; its weight vanishes with its first two derivatives at the other edge.
      const blank: IAutoMovieConstructionBandEdge.ILoopJet = { p: zero, d1: zero, d2: zero };
      function displacement(
        on: IAutoMovieConstructionBandEdge.Loop,
        station: number,
      ): ReturnType<IAutoMovieConstructionBandEdge.Loop> {
        const edgeJet = on(c);
        if (!edgeJet.success) return edgeJet;
        const original = strip.jet(station, c);
        if (!original.success) return original;
        return { success: true, value: {
          p: AutoMovieEngineSolidVector.sub(edgeJet.value.p, original.value.p),
          d1: AutoMovieEngineSolidVector.sub(edgeJet.value.d1, original.value.v),
          d2: AutoMovieEngineSolidVector.sub(edgeJet.value.d2, original.value.vv),
        } };
      }
      const last = s === 0 ? { success: true as const, value: blank } : displacement(edge, length);
      if (!last.success) return last;
      const first = start === undefined || s === 1
        ? { success: true as const, value: blank }
        : displacement(start, 0);
      if (!first.success) return first;
      const { p: D, d1: D1, d2: D2 }: IAutoMovieConstructionBandEdge.ILoopJet = last.value;
      const { p: A, d1: A1, d2: A2 }: IAutoMovieConstructionBandEdge.ILoopJet = first.value;
      return { ...read, value: {
        p: AutoMovieEngineSolidVector.combine([
          [1, base.p],
          [V, D],
          [1 - V, A],
        ]),
        u: AutoMovieEngineSolidVector.combine([
          [1, base.u],
          [V1, D],
          [-V1, A],
        ]),
        v: AutoMovieEngineSolidVector.combine([
          [1, base.v],
          [V, D1],
          [1 - V, A1],
        ]),
        uu: AutoMovieEngineSolidVector.combine([
          [1, base.uu],
          [V2, D],
          [-V2, A],
        ]),
        uv: AutoMovieEngineSolidVector.combine([
          [1, base.uv],
          [V1, D1],
          [-V1, A1],
        ]),
        vv: AutoMovieEngineSolidVector.combine([
          [1, base.vv],
          [V, D2],
          [1 - V, A2],
        ]),
      } };
    },
  };
}
