import assert from "node:assert/strict";
import { requireGeometryValue } from "../../../test/engine/geometry/requireGeometryValue";
import { readGeometryRefusal } from "../../../test/engine/geometry/readGeometryRefusal";
import { describe, test } from "vitest";
import type { IAutoMovieViewConic } from "@automovie/interface";

import type { Direction } from "../Direction";
import { direction } from "./direction";

describe("direction", () => {
  test("reads a ray's world point out of its quarter and its unit frame", () => {
    const at: Direction = requireGeometryValue(direction({
      point: [0, 5],
      quarter: 1,
    } as unknown as IAutoMovieViewConic.IRay));
    assert.deepEqual(at.p, [-5, 0]);
    assert.deepEqual(at.radial, [-1, 0]);
    assert.equal(at.turn[0], -0);
    assert.equal(at.turn[1], -1);
  });

  test("refuses a ray at the origin", () => {
    assert.match(
      readGeometryRefusal(direction({ point: [0, 0], quarter: 2 } as unknown as IAutoMovieViewConic.IRay)),
      /no positive norm/,
    );
  });
});
