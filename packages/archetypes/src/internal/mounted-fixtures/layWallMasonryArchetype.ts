import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeWall } from "../../architecture/AutoMovieArchetypeWall";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { AutoMovieArchetypeFracture } from "../../core/AutoMovieArchetypeFracture";
import { WALL_MASONRY_MODULE } from "./WALL_MASONRY_MODULE";

/**
 * Lay a wall in half-bond masonry courses from the floor up, each block a
 * module long and a course high, clipped to the wall's ends and top. Each
 * block whose centre lies inside the breach is its own part and fragment set;
 * the rest of a breached course is one bar on each side of the breach, and each
 * run of unbreached courses one slab.
 *
 * @param builder The wall's builder.
 * @param size The wall's length along `X`, height and thickness along `Z`,
 *   metres.
 * @param breach The breach on the wall's face.
 * @param color The wall's colour.
 * @returns The breach's fragment sets, one per block, bottom course first;
 *   empty when no block's centre lies inside the breach.
 */
export function layWallMasonryArchetype<Id extends string, Dimension extends string>(
  builder: AutoMovieArchetypeBuilder<Id, Dimension>,
  size: Readonly<{ length: number; height: number; thickness: number }>,
  breach: Readonly<AutoMovieArchetypeWall.IBreach>,
  color: string,
): AutoMovieArchetypeFracture.ISet[] {
  const { length, height, thickness } = size;
  const half: number = length / 2;
  const unit: number = WALL_MASONRY_MODULE.length;
  const rise: number = WALL_MASONRY_MODULE.height;
  const sets: AutoMovieArchetypeFracture.ISet[] = [];
  const box = (id: string, from: number, to: number, low: number, high: number): void => {
    builder.box(
      id,
      AutoMovieEngineVector3.create(to - from, high - low, thickness),
      AutoMovieEngineVector3.create((from + to) / 2, (low + high) / 2, 0),
      { color },
    );
  };
  // The first whole course of a run not yet laid, and its bottom.
  let slab: number | null = null;
  let slabLow: number = 0;
  let course: number = 0;
  for (; course * rise < height; ++course) {
    const low: number = course * rise;
    const high: number = Math.min(low + rise, height);
    const middle: number = (low + high) / 2;
    // Odd courses start half a block out, so every head joint falls over a block's middle.
    const start: number = -half - (course % 2) * (unit / 2);
    const broken: { id: string; from: number; to: number }[] = [];
    for (let k: number = 0; start + k * unit < half; ++k) {
      const from: number = Math.max(start + k * unit, -half);
      const to: number = Math.min(start + (k + 1) * unit, half);
      const centre: number = (from + to) / 2;
      if (
        Math.abs(centre - breach.centre) <= breach.width / 2 &&
        middle >= breach.bottom &&
        middle <= breach.bottom + breach.height
      )
        broken.push({ id: `block.${course}.${k}`, from, to });
    }
    if (broken.length === 0) {
      if (slab === null) {
        slab = course;
        slabLow = low;
      }
      continue;
    }
    if (slab !== null) {
      box(`courses.${slab}-${course - 1}`, -half, half, slabLow, low);
      slab = null;
    }
    // The blocks a rectangle holds in one course are consecutive.
    const first: number = broken[0]!.from;
    const last: number = broken[broken.length - 1]!.to;
    if (first > -half) box(`course.${course}.left`, -half, first, low, high);
    for (const block of broken) {
      box(block.id, block.from, block.to, low, high);
      sets.push({ id: block.id, parts: [block.id] });
    }
    if (last < half) box(`course.${course}.right`, last, half, low, high);
  }
  if (slab !== null) box(`courses.${slab}-${course - 1}`, -half, half, slabLow, height);
  return sets;
}
