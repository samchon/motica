import {
  AutoMovieEngineMath,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanToothPlacement,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanToothCrownSections } from "./IHumanToothCrownSections";
import { humanToothCrownSections } from "./humanToothCrownSections";

/**
 * The dental arch's plan grown by a clearance: the half width, at a forward
 * place, of the convex hull of every crown's held sections in the horizontal
 * plane, each point grown by the clearance.
 *
 * Each section contributes its four extremes and its four shoulder points,
 * `(1 + shoulder) / 2` of the way to the corners of its extremes, which lie on
 * its conic quarters. Growing every point by a disc before the hull grows the
 * hull itself by the clearance (a Minkowski sum); each disc is a circumscribed
 * polygon, so the grown hull never falls short of the clearance.
 *
 * @param teeth The teeth.
 * @param clearance The growth, mm, nonnegative.
 * @returns The grown hull's half width at a forward place `x`, mm; zero where
 *   `x` misses it.
 */
export function humanMouthArchEnvelope(
  teeth: readonly IAutoMovieHumanToothPlacement[],
  clearance: number,
): (x: number) => number {
  const radius: number = clearance / Math.cos(Math.PI / RIM);
  const points: IAutoMovieVector3[] = [];
  for (const tooth of teeth) {
    const crown: IHumanToothCrownSections = humanToothCrownSections(tooth);
    const r: number = (1 + crown.shoulder) / 2;
    for (const [above, half, labial, lingual] of crown.held) {
      const centre: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
        tooth.neck,
        AutoMovieEngineSolidVector.scale(crown.axis, above),
      );
      const reaches: [number, number][] = [
        [half, 0],
        [-half, 0],
        [0, labial],
        [0, -lingual],
        [r * half, r * labial],
        [-r * half, r * labial],
        [r * half, -r * lingual],
        [-r * half, -r * lingual],
      ];
      for (const [a, b] of reaches) {
        const p: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
          centre,
          AutoMovieEngineSolidVector.add(
            AutoMovieEngineSolidVector.scale(crown.u, a),
            AutoMovieEngineSolidVector.scale(crown.v, b),
          ),
        );
        for (let k: number = 0; k < RIM; ++k) {
          const angle: number = (2 * Math.PI * k) / RIM;
          points.push({
            x: p[0] + radius * Math.cos(angle),
            y: 0,
            z: p[2] + radius * Math.sin(angle),
          });
        }
      }
    }
  }
  const hull: IAutoMovieVector3[] = AutoMovieEngineMath.prepareConvexHull2D()(
    points,
  );
  return (x: number): number => {
    let reach: number = 0;
    for (let i: number = 0; i < hull.length; ++i) {
      const a: IAutoMovieVector3 = hull[i]!;
      const b: IAutoMovieVector3 = hull[(i + 1) % hull.length]!;
      if ((a.x - x) * (b.x - x) > 0 || a.x === b.x) continue;
      const z: number = a.z + ((b.z - a.z) * (x - a.x)) / (b.x - a.x);
      reach = Math.max(reach, Math.abs(z));
    }
    return reach;
  };
}

/** Sides of the polygon each point's disc is grown by. */
const RIM: number = 32;
