import type { IAutoMovieSwivelArcs } from "@automovie/interface";

import { RAD2DEG } from "../../rotation/quaternion/RAD2DEG";
import { prepareLowestSinusoid } from "../../swivel-arcs/prepareLowestSinusoid";
import { scaledSinusoid } from "../../swivel-arcs/scaledSinusoid";
import type { ISwivelJointRead } from "./ISwivelJointRead";

/**
 * Prepare an axis reading's angle range over swivels `low` to `high` degrees,
 * in the chart's rest-relative degrees, at the alias nearest `centre`.
 *
 * Each sinusoid's range over the swivels is closed form
 * (`prepareLowestSinusoid`). A middle angle is `asin(s)`, or `180 - asin(s)`
 * in the alternate chart, monotone in its sine. An outer angle is
 * `turn · atan2(y, x)`, a half turn more in the alternate chart, where the
 * vector is negated; a range of the vector clear of the origin is a box seen
 * within a half turn, whose directions span its corners'. Null where the
 * vector's range holds the origin: every direction may be read there.
 */
export function prepareSwivelReadingRange(
  read: ISwivelJointRead,
  alternate: boolean,
  centre: number,
): (low: number, high: number) => readonly [number, number] | null {
  function aliased(from: number, to: number): readonly [number, number] {
    const shift: number = 360 * Math.round((centre - (from + to) / 2) / 360);
    return [from + shift, to + shift];
  }
  if (read.type === "middle") {
    const sine: (low: number, high: number) => readonly [number, number] =
      prepareSinusoidRange(read.sine);
    return (low: number, high: number): readonly [number, number] => {
      const [least, most] = sine(low, high);
      const p: number = Math.asin(Math.max(-1, Math.min(1, least))) * RAD2DEG;
      const q: number = Math.asin(Math.max(-1, Math.min(1, most))) * RAD2DEG;
      return alternate ? aliased(180 - q, 180 - p) : aliased(p, q);
    };
  }
  const xs: (low: number, high: number) => readonly [number, number] =
    prepareSinusoidRange(read.x);
  const ys: (low: number, high: number) => readonly [number, number] =
    prepareSinusoidRange(read.y);
  const half: number = alternate ? 180 : 0;
  return (low: number, high: number): readonly [number, number] | null => {
    const [x0, x1] = xs(low, high);
    const [y0, y1] = ys(low, high);
    if (x0 <= 0 && x1 >= 0 && y0 <= 0 && y1 >= 0) return null;
    const middle: number =
      Math.atan2((y0 + y1) / 2, (x0 + x1) / 2) * RAD2DEG;
    let least: number = Infinity;
    let most: number = -Infinity;
    for (const x of [x0, x1])
      for (const y of [y0, y1]) {
        const turn: number = Math.atan2(y, x) * RAD2DEG - middle;
        const angle: number = middle + turn - 360 * Math.round(turn / 360);
        if (angle < least) least = angle;
        if (angle > most) most = angle;
      }
    return read.turn === 1
      ? aliased(least + half, most + half)
      : aliased(half - most, half - least);
  };
}

/** Prepare a sinusoid's least and greatest values over an interval of swivels. */
function prepareSinusoidRange(
  f: IAutoMovieSwivelArcs.ISinusoid,
): (low: number, high: number) => readonly [number, number] {
  const least: (low: number, high: number) => number =
    prepareLowestSinusoid(f);
  const most: (low: number, high: number) => number = prepareLowestSinusoid(
    scaledSinusoid(f, -1),
  );
  return (low: number, high: number): readonly [number, number] => [
    least(low, high),
    -most(low, high),
  ];
}
