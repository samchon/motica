import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieViewOutline } from "@automovie/interface";

import { value } from "./value";
import { readMissingGeometryRefusal } from "../../test/engine/geometry/readMissingGeometryRefusal";

// y = x in x = sqrt(s) about the bottom pole 0.
const root: IAutoMovieViewOutline.IOutline = {
  knots: [],
  domain: [1, 4],
  ends: {},
  parameter: { type: "root", pole: 0, end: "bottom" },
  spline: { xs: [1, 2], ys: [1, 2], curvatures: [0, 0] },
};

describe("value", () => {
  test("reads the value at the mapped parameter", () => {
    assert.deepEqual(value(root, 2.25), { success: true, value: 1.5 });
  });

  test("refuses a station outside the parameter domain", () => {
    assert.equal(
      readMissingGeometryRefusal(value(root, -1)),
      "station -1 overflows inside the source parameter domain",
    );
  });
});
