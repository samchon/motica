import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftPhaseSource, IAutoMovieViewConic, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { NUMBER } from "../../conic/engineConicFieldJet/NUMBER";
import { curvatures } from "../../conic/engineConicPreparation/curvatures";
import { create } from "../../conic/engineViewConic/create";
import { prepare } from "./prepare";

const E: number = Math.SQRT2 - 1;

/** The exact circle of radius r as a four-quarter conic. */
function circle(r: number): IAutoMovieViewConic.ICurve {
  return create([r, r, r, r], [E, E, E, E], curvatures(NUMBER, [r, r, r, r], [E, E, E, E]));
}

const SHAPE: string =
  "native phase source needs matching curves and at least two increasing coordinates of representable width";

describe("prepare", () => {
  test("gives two stations the linear cardinal slopes and no curvature", () => {
    const curves: IAutoMovieViewConic.ICurve[] = [circle(2), circle(4)];
    const result: IAutoMovieResult<
      IAutoMovieLoftPhaseSource.ISource,
      IAutoMovieGeometryError,
      null
    > = prepare([0, 1], curves);
    assert.deepEqual(result, {
      success: true,
      value: {
        coordinates: [0, 1],
        curves,
        slopes: [
          [-1, 1],
          [-1, 1],
        ],
        curvatures: [
          [0, 0],
          [0, 0],
        ],
      },
    });
  });

  test("refuses too few, mismatched or non-increasing coordinates", () => {
    for (const [coordinates, count] of [
      [[0], 1],
      [[0, 1], 3],
      [[0, 0], 2],
      [[1, 0], 2],
      [[-Number.MAX_VALUE, Number.MAX_VALUE], 2],
    ] as const)
      assert.deepEqual(
        readGeometryRefusal(prepare(coordinates, Array.from({ length: count }, (): IAutoMovieViewConic.ICurve => circle(1)))),
        SHAPE,
      );
  });

  test("refuses a failed curve, missing quarters and malformed quarter data", () => {
    assert.deepEqual(readGeometryRefusal(prepare([0, 1], [circle(1), { quarters: [], failure: "refused" }])), "native phase source is not admitted: refused");
    const three: IAutoMovieViewConic.ICurve = circle(1);
    three.quarters = three.quarters.slice(0, 3);
    assert.deepEqual(readGeometryRefusal(prepare([0, 1], [circle(1), three])), "native phase source is not admitted: four quarters required");
    const flat: IAutoMovieViewConic.ICurve = circle(1);
    flat.quarters[2]!.shoulder = 1;
    assert.deepEqual(readGeometryRefusal(prepare([0, 1], [circle(1), flat])), "native phase source has malformed quarter data");
  });
});
