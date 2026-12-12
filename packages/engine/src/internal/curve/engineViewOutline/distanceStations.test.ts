import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieViewOutline } from "@automovie/interface";

import { distanceStations } from "./distanceStations";
import { readMissingGeometryRefusal } from "../../test/engine/geometry/readMissingGeometryRefusal";

// The graph y = s on [0, 2].
const line: IAutoMovieViewOutline.IOutline = {
  knots: [
    { site: "a", station: 0, value: 0 },
    { site: "b", station: 2, value: 2 },
  ],
  domain: [0, 2],
  ends: {},
  parameter: undefined,
  spline: { xs: [0, 2], ys: [0, 2], curvatures: [0, 0] },
};

describe("distanceStations", () => {
  test("adds the foot of the perpendicular to the domain ends", () => {
    // The nearest point of y = s to (2, 0) is (1, 1).
    assert.deepEqual(distanceStations(line, 2, 0, [0, 2]), {
      success: true,
      value: [0, 1, 2],
    });
  });

  test("returns a degenerate domain's only station", () => {
    assert.deepEqual(distanceStations(line, 2, 0, [1.5, 1.5]), {
      success: true,
      value: [1.5],
    });
  });

  test("refuses a foreign domain and an angle parameter", () => {
    assert.equal(
      readMissingGeometryRefusal(distanceStations(line, 2, 0, [-1, 1])),
      "source graph distance needs a target and closed domain within its source knots",
    );
    const angled = distanceStations(
      { ...line, parameter: { type: "angle", bottom: 0, top: 2 } },
      2,
      0,
      [0, 2],
    );
    assert.equal(angled.success, false);
  });
});
