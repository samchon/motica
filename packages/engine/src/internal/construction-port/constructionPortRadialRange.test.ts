import type { IAutoMovieConstructionPortLoop } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { AutoMovieEngineConstruction } from "../../geometry/AutoMovieEngineConstruction";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { constructionPortRadialRange } from "./constructionPortRadialRange";

const loop: IAutoMovieConstructionPortLoop = {
  centre: { station: 0, phase: 0 },
  semi: { stationMetres: 1, phaseRadians: 0.5 },
  sense: 1,
};

describe("constructionPortRadialRange", () => {
  test("retains the conservative finite station bound along the positive radial axis", () => {
    const maximum = requireGeometryValue(
      constructionPortRadialRange(
        loop, 0, [-2000, 2000], [-1, 1], 1,
      ),
    );
    assert.ok(maximum < 2 && 2 - maximum < 1e-12);
    assert.equal(
      AutoMovieEngineConstruction.constructionPortRadialRange(loop, 0, [-2000, 2000], [-1, 1], 1),
      maximum,
    );
  });

  test("reports an original control beyond the station bound", () => {
    const result = constructionPortRadialRange(
      loop, 0, [-2000, 2000], [-1, 1], 3,
    );
    assert.ok(!result.success);
    assert.equal(result.value, null);
    const [finding] = result.errors;
    assert.equal(finding?.path, "$input.originalShare");
    assert.equal(finding?.value, 3);
    assert.match(finding?.reason ?? "", /original control/);
  });
});
