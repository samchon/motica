import type {
  IAutoMovieConstructionSplitSeam,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector as V } from "../../geometry/AutoMovieEngineSolidVector";
import type { IPrepareSplitForkSkinFork } from "./IPrepareSplitForkSkinFork";
import type { IPrepareSplitForkSkinReading } from "./IPrepareSplitForkSkinReading";
import { PREPARE_SPLIT_FORK_SKIN_TURN } from "./PREPARE_SPLIT_FORK_SKIN_TURN";
import type { PrepareSplitForkSkinField } from "./PrepareSplitForkSkinField";
import type { PrepareSplitForkSkinJet } from "./PrepareSplitForkSkinJet";
import type { PrepareSplitForkSkinPair } from "./PrepareSplitForkSkinPair";
import type { PrepareSplitForkSkinVec } from "./PrepareSplitForkSkinVec";
import { prepareSplitForkSkinFork } from "./prepareSplitForkSkinFork";
import { prepareSplitForkSkinMultiply } from "./prepareSplitForkSkinMultiply";
import { prepareSplitForkSkinPlaneWindow } from "./prepareSplitForkSkinPlaneWindow";
import { stationWindow } from "./stationWindow";

interface IPreparedSplitForkSkin {
  carry(surface: IAutoMovieSolidSurface, length: number, reverse: boolean): IAutoMovieSolidSurface;
}

/**
 * Carry the actual host skin across the fork in its chart, then change its
 * normal height by the seam's distance from that continuation. Express the
 * distance in the continued host's station so both bands read one physical
 * surface along the common seam. It and its first two derivatives vanish at the
 * fork after the seam's endpoint curvature has been matched.
 */
export function prepareSplitForkSkin(
  host: IAutoMovieSolidSurface,
  station: number,
  inward: 1 | -1,
  phases: PrepareSplitForkSkinPair,
  seam: IAutoMovieConstructionSplitSeam.ISeam,
): IAutoMovieResult<IPreparedSplitForkSkin, IAutoMovieGeometryError, null> {
  // Limit the continuation to the junction. The rest of the band uses its
  // authored strip. Use the length of this seam to scale the window.
  const radius: number = seam.length / 32;
  const forks: IPrepareSplitForkSkinFork[] = [];
  for (const [index, phase] of phases.entries()) {
    const fork = prepareSplitForkSkinFork(host, station, inward, phase, seam, index === 0, radius);
    if (!fork.success) return fork;
    forks.push(fork.value);
  }
  return { success: true, value: {
    carry(
      surface: IAutoMovieSolidSurface,
      length: number,
      reverse: boolean,
    ): IAutoMovieSolidSurface {
      const arc: PrepareSplitForkSkinPair = reverse ? [phases[1], phases[0] + PREPARE_SPLIT_FORK_SKIN_TURN] : phases;
      const limit: number = Math.min(1.65 * radius, length);
      const jet = (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => {
        const sampled = surface.jet(u, v);
        if (!sampled.success || u < 0 || u >= limit) return sampled;
        const stock: PrepareSplitForkSkinJet = sampled.value;
        const curtain: PrepareSplitForkSkinField = stationWindow(u, limit);
        for (const chart of forks) {
          const radial: PrepareSplitForkSkinField = prepareSplitForkSkinPlaneWindow(chart, stock, radius);
          if (radial[0] === 0) continue;
          const clock: number = v - PREPARE_SPLIT_FORK_SKIN_TURN * Math.floor(v / PREPARE_SPLIT_FORK_SKIN_TURN);
          const phase: number | undefined =
            u === 0 && clock <= Math.PI
              ? arc[0] + ((arc[1] - arc[0]) * clock) / Math.PI
              : undefined;
          const projected = chart.read(stock, phase);
          if (!projected.success) return projected;
          const { station: s, distance: d }: IPrepareSplitForkSkinReading = projected.value;
          const distance = chart.seamDistance(s[0]);
          if (!distance.success) return distance;
          const { value: h, first: h1, second: h2 } = distance.value;
          const lift: PrepareSplitForkSkinField = prepareSplitForkSkinMultiply(prepareSplitForkSkinMultiply(radial, curtain), [
            d[0] - h,
            d[1] - h1 * s[1],
            d[2] - h1 * s[2],
            d[3] - h2 * s[1] * s[1] - h1 * s[3],
            d[4] - h2 * s[1] * s[2] - h1 * s[4],
            d[5] - h2 * s[2] * s[2] - h1 * s[5],
          ]);
          const move = (p: PrepareSplitForkSkinVec, amount: number): PrepareSplitForkSkinVec =>
            V.add(p, V.scale(chart.normal, amount));
          return { ...sampled, value: {
            p: u === 0 ? stock.p : move(stock.p, lift[0]),
            u: move(stock.u, lift[1]),
            v: u === 0 ? stock.v : move(stock.v, lift[2]),
            uu: move(stock.uu, lift[3]),
            uv: move(stock.uv, lift[4]),
            vv: u === 0 ? stock.vv : move(stock.vv, lift[5]),
          } };
        }
        return sampled;
      };
      return {
        ...surface,
        jet,
        ...(surface.point === undefined
          ? {}
          : { point: (u: number, v: number) => {
              const sampled = jet(u, v);
              return sampled.success ? { ...sampled, value: sampled.value.p } : sampled;
            } }),
      };
    },
  } };
}
