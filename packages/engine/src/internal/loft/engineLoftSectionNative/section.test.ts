import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieViewChain } from "@automovie/interface";

import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { section } from "./section";
import { valued } from "./valued";

const E: number = Math.SQRT2 - 1;

describe("section", () => {
  test("admits the numeric chain of a zero-touch circle", () => {
    const out: IAutoMovieViewChain.ISection = requireGeometryValue(section(
      requireGeometryValue(
        valued({
          extents: [2, 2, 2, 2],
          shoulders: [E, E, E, E],
          touch: [0, 0, 0, 0],
        }),
      ),
    ));
    assert.equal(out.fault, null);
  });
});
