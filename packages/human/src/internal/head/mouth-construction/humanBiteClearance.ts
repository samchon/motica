import {
  AutoMovieEnginePhysics,
  type AutoMovieEnginePhysicsGjkTypes,
  AutoMovieEngineSolidVector as Vector,
  AutoMovieEngineViewSection,
} from "@automovie/engine";
import type {
  IAutoMovieHumanToothPlacement,
  IAutoMovieVector3,
  IAutoMovieViewSection,
} from "@automovie/interface";

import { HUMAN_MOUTH_CLOSED } from "../mouth/HUMAN_MOUTH_CLOSED";
import { HUMAN_CROWN_SAMPLES } from "./HUMAN_CROWN_SAMPLES";
import type { IHumanToothCrownSections } from "./IHumanToothCrownSections";
import { humanToothCrownRows } from "./humanToothCrownRows";
import { humanToothCrownSections } from "./humanToothCrownSections";

/**
 * Free space required below the nominal occlusion. Each hull uses the
 * original crown width before the arch fit can reduce it. The two quadrants
 * mirror each other, so the right half determines the slide for both.
 * See docs/sources/makehuman-oral-proxies.md for the convex approximation.
 *
 * @param teeth Placed crowns in the nominal bite.
 * @returns Downward translation of the entire lower arch, mm.
 */
export function humanBiteClearance(
  teeth: readonly IAutoMovieHumanToothPlacement[],
): number {
  const distance: ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeGjk> =
    AutoMovieEnginePhysics.preparePhysicalShapeGjk(0);
  const right: IAutoMovieHumanToothPlacement[] = teeth.filter(
    (tooth: IAutoMovieHumanToothPlacement): boolean => tooth.neck[2] > 0,
  );
  function row(jaw: "upper" | "lower"): AutoMovieEnginePhysicsGjkTypes.ISolid[] {
    return right.filter((tooth: IAutoMovieHumanToothPlacement): boolean => tooth.jaw === jaw).map(hull);
  }
  const upper: AutoMovieEnginePhysicsGjkTypes.ISolid[] = row("upper");
  const lower: AutoMovieEnginePhysicsGjkTypes.ISolid[] = row("lower");
  let drop: number = 0;
  for (const a of upper)
    for (const b of lower) {
      function clear(slide: number): boolean {
        return distance(a, {
          points: b.points.map(({ x, y, z }: IAutoMovieVector3): IAutoMovieVector3 => ({ x, y: y - slide, z })),
          radius: b.radius,
        }).lower > 0;
      }
      if (clear(drop)) continue;
      // The Minkowski difference is convex. On the vertical ray from an
      // occupied point it ends once, no later than separated height ranges.
      let low: number = drop;
      let high: number = Math.max(...b.points.map((p: IAutoMovieVector3): number => p.y)) -
        Math.min(...a.points.map((p: IAutoMovieVector3): number => p.y)) + 2 * (a.radius + b.radius);
      while (high - low > a.radius) {
        const middle: number = (low + high) / 2;
        if (clear(middle)) high = middle;
        else low = middle;
      }
      drop = high;
    }
  return drop * 1000;
}

/** Sample the conic crowns at the same angular resolution as their lofts. */
function hull(tooth: IAutoMovieHumanToothPlacement): AutoMovieEnginePhysicsGjkTypes.ISolid {
  const crown: IHumanToothCrownSections = humanToothCrownSections(tooth);
  const w: number = crown.shoulder;
  const points: IAutoMovieVector3[] = [];
  function append(height: number, u: number, v: number): void {
    const [x, y, z] = Vector.combine([
      [1, tooth.neck], [height, crown.axis], [u, crown.u], [v, crown.v],
    ]);
    points.push({ x: x / 1000, y: y / 1000, z: z / 1000 });
  }
  append(tooth.crown.height, 0, 0);
  for (const [height, half, labial, lingual] of humanToothCrownRows(crown, tooth.crown.height)) {
    const section: IAutoMovieViewSection.ISection = AutoMovieEngineViewSection.bare(
      { extents: [half, labial, half, lingual] },
      [w, w, w, w],
    );
    for (let i: number = 0; i < HUMAN_CROWN_SAMPLES; ++i) {
      const angle: number = (2 * Math.PI * i) / HUMAN_CROWN_SAMPLES;
      const [radius] = AutoMovieEngineViewSection.radius(section, angle);
      append(height, radius * Math.cos(angle), radius * Math.sin(angle));
    }
  }
  return { points, radius: HUMAN_MOUTH_CLOSED / 1000 };
}
