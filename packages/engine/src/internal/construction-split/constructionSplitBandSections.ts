import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionBandProfile64,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import type { IConstructionSplitBandSectionsResultItem } from "./IConstructionSplitBandSectionsResultItem";
import { constructionSplitBandClamped } from "./constructionSplitBandClamped";
import { weightConstructionSplitBand } from "./weightConstructionSplitBand";

/**
 * Build a profiled band's interior cross sections, in increasing share.
 *
 * At each share a profile names (`IAutoMovieConstructionBandProfile64`),
 * each column's plain-band point moves along the inward unit normal by the
 * windowed sum of profile depths, with the depth's own slope and bend. The
 * normal's turn is left out of the derivatives, so the strip stays a C2
 * piecewise quintic and its rails keep their 2-jets. `plain` runs station 0
 * to `L` mm from loop to rail; the `n` columns sit at clocks `2 pi k / n`;
 * `normals` defaults to the plain band.
 */
export function constructionSplitBandSections(
  plain: IAutoMovieSolidSurface,
  L: number,
  n: number,
  profiles: readonly IAutoMovieConstructionBandProfile64[],
  normals: IAutoMovieSolidSurface = plain,
): IAutoMovieResult<IConstructionSplitBandSectionsResultItem[], IAutoMovieGeometryError, null> {
  const shares: number[] = [
    ...new Set(
      profiles.flatMap((p: IAutoMovieConstructionBandProfile64): number[] =>
        p.knots.map((k: [number, number]): number => k[0]),
      ),
    ),
  ].sort((a: number, b: number): number => a - b);
  const depths: ((t: number) => [number, number, number])[] = profiles.map(
    (
      p: IAutoMovieConstructionBandProfile64,
    ): ((t: number) => [number, number, number]) =>
      constructionSplitBandClamped(
        [0, ...p.knots.map((k: [number, number]): number => k[0]), 1],
        [0, ...p.knots.map((k: [number, number]): number => k[1]), 0],
      ),
  );
  const clocks: number[] = Array.from(
    { length: n },
    (_: unknown, k: number): number => (2 * Math.PI * k) / n,
  );
  const columns: number[][] = clocks.map((clock: number): number[] =>
    profiles.map((profile): number => weightConstructionSplitBand(clock, profile)),
  );
  const lengthSquared: number = L * L;
  const sections: IConstructionSplitBandSectionsResultItem[] = [];
  for (const t of shares) {
    const station: number = t * L;
    const depthJets: [number, number, number][] = depths.map((depth) => depth(t));
    const jets: IConstructionSplitBandSectionsResultItem["jets"] = [];
    for (const [k, c] of clocks.entries()) {
      const sampled: ReturnType<IAutoMovieSolidSurface["jet"]> = plain.jet(station, c);
      if (!sampled.success) return sampled;
      const { p, u, uu } = sampled.value;
      const d1: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(u, L);
      const d2: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(uu, lengthSquared);
      const carried: ReturnType<IAutoMovieSolidSurface["jet"]> =
        normals === plain ? sampled : normals.jet(station, c);
      if (!carried.success) return carried;
      const normal: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
        AutoMovieEngineSolidVector.scale(
          AutoMovieEngineSolidVector.cross(carried.value.u, carried.value.v),
          normals.orientation,
        ),
      );
      if (normal === null) {
        jets.push([[...p], d1, d2]);
        continue;
      }
      const depth: [number, number, number] = [0, 0, 0];
      for (const [i, weight] of columns[k]!.entries()) {
        const [value, slope, bend] = depthJets[i]!;
        depth[0] += weight * value;
        depth[1] += weight * slope;
        depth[2] += weight * bend;
      }
      jets.push([
        AutoMovieEngineSolidVector.sub(p, AutoMovieEngineSolidVector.scale(normal, depth[0])),
        AutoMovieEngineSolidVector.sub(d1, AutoMovieEngineSolidVector.scale(normal, depth[1])),
        AutoMovieEngineSolidVector.sub(d2, AutoMovieEngineSolidVector.scale(normal, depth[2])),
      ]);
    }
    sections.push({ t, jets });
  }
  return { success: true, value: sections };
}
