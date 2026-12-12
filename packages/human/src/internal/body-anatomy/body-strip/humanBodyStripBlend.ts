import {
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanBodyStrip,
} from "@automovie/interface";

/**
 * Quintic Hermite blend of a column's edges at w (`order` 0) or its w
 * derivative (`order` 1): weights of the start point, start tangent,
 * start second derivative, end second derivative, end tangent, end point.
 */
export function humanBodyStripBlend(
  c: IAutoMovieHumanBodyStrip.IColumn,
  w: number,
  order: 0 | 1,
): AutoMovieVector3Tuple {
  const w2: number = w * w;
  const w3: number = w2 * w;
  const w4: number = w3 * w;
  const h: number[] =
    order === 0
      ? [
          1 - 10 * w3 + 15 * w4 - 6 * w4 * w,
          w - 6 * w3 + 8 * w4 - 3 * w4 * w,
          0.5 * w2 - 1.5 * w3 + 1.5 * w4 - 0.5 * w4 * w,
          0.5 * w3 - w4 + 0.5 * w4 * w,
          -4 * w3 + 7 * w4 - 3 * w4 * w,
          10 * w3 - 15 * w4 + 6 * w4 * w,
        ]
      : [
          -30 * w2 + 60 * w3 - 30 * w4,
          1 - 18 * w2 + 32 * w3 - 15 * w4,
          w - 4.5 * w2 + 6 * w3 - 2.5 * w4,
          1.5 * w2 - 4 * w3 + 2.5 * w4,
          -12 * w2 + 28 * w3 - 15 * w4,
          30 * w2 - 60 * w3 + 30 * w4,
        ];
  return AutoMovieEngineSolidVector.sum(
    AutoMovieEngineSolidVector.scale(c.A, h[0]!),
    AutoMovieEngineSolidVector.scale(c.a1, h[1]! * c.l),
    AutoMovieEngineSolidVector.scale(c.a2, h[2]! * c.l * c.l),
    AutoMovieEngineSolidVector.scale(c.c2, h[3]! * c.l * c.l),
    AutoMovieEngineSolidVector.scale(c.c1, h[4]! * c.l),
    AutoMovieEngineSolidVector.scale(c.C, h[5]!),
  );
}
