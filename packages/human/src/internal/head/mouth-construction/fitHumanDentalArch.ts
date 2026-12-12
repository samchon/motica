import { AutoMovieEngineSolidVector as Vector } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanToothPlacement,
} from "@automovie/interface";

import { HUMAN_MOUTH_CLOSED } from "../mouth/HUMAN_MOUTH_CLOSED";
import type { IHumanToothCrownSections } from "./IHumanToothCrownSections";
import { humanToothCrownSections } from "./humanToothCrownSections";

/**
 * Fit adjacent convex crowns to opposite sides of a common plane. The
 * mesiodistal scale leaves the cusp axes, depth and taper intact. See the
 * derivation in docs/sources/makehuman-oral-proxies.md.
 *
 * @param arch One arch in order from one last molar to the other.
 * @returns The fitted sections in arch order.
 */
export function fitHumanDentalArch(
  arch: readonly IAutoMovieHumanToothPlacement[],
): IHumanToothCrownSections[] {
  const crowns: IHumanToothCrownSections[] = arch.map(humanToothCrownSections);
  const scales: number[] = new Array<number>(arch.length).fill(1);
  const centres: AutoMovieVector3Tuple[] = arch.map((tooth: IAutoMovieHumanToothPlacement): AutoMovieVector3Tuple =>
    Vector.combine([[1, tooth.neck], [tooth.crown.height / 2, tooth.axis]]),
  );
  for (let i: number = 1; i < arch.length; ++i) {
    const a: IAutoMovieHumanToothPlacement = arch[i - 1]!;
    const b: IAutoMovieHumanToothPlacement = arch[i]!;
    // The tangents point away from the midline on both sides.
    const tangent: AutoMovieVector3Tuple = Vector.combine([
      [Math.sign(a.neck[2]), a.along],
      [Math.sign(b.neck[2]), b.along],
    ]);
    tangent[1] = -(Vector.dot(tangent, a.axis) / a.axis[1] +
      Vector.dot(tangent, b.axis) / b.axis[1]) / 2;
    const normal: AutoMovieVector3Tuple = Vector.unit(tangent)!;
    const share: number = a.crown.width / (a.crown.width + b.crown.width);
    const origin: AutoMovieVector3Tuple = Vector.combine([
      [1 - share, centres[i - 1]!],
      [share, centres[i]!],
    ]);
    limit(i - 1, origin, normal);
    limit(i, origin, Vector.scale(normal, -1));
  }
  crowns.forEach((crown: IHumanToothCrownSections, i: number): void => {
    for (const row of crown.held) row[1] *= scales[i]!;
  });
  return crowns;

  function limit(
    index: number,
    origin: AutoMovieVector3Tuple,
    normal: AutoMovieVector3Tuple,
  ): void {
    const tooth: IAutoMovieHumanToothPlacement = arch[index]!;
    const crown: IHumanToothCrownSections = crowns[index]!;
    const offset: number = Vector.dot(normal, Vector.sub(origin, tooth.neck));
    const along: number = Vector.dot(normal, crown.axis);
    const across: number = Math.abs(Vector.dot(normal, crown.u));
    const depth: number = Vector.dot(normal, crown.v);
    const w: number = crown.shoulder / (1 - crown.shoulder);
    for (const [height, half, labial, lingual] of crown.held) {
      const d: number = offset - along * height - HUMAN_MOUTH_CLOSED;
      const b: number = depth > 0 ? depth * labial : -depth * lingual;
      if (d <= b) throw new Error(`${tooth.name} crosses its neighbour at zero width`);
      const q: number = 2 * w * b / (Math.sqrt(d - b + 4 * w * w * b) + Math.sqrt(d - b));
      scales[index] = Math.min(scales[index]!, (d - q * q) / (across * half));
    }
  }
}
