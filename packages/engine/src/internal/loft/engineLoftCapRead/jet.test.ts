import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftChain } from "@automovie/interface";

import { jet } from "./jet";

const chain: IAutoMovieLoftChain = {
  name: "column",
  order: 4,
  rule: "polar",
  samples: 4,
  layers: [
    { y: 0, coefficients: [], slopes: [] },
    { y: 10, coefficients: [], slopes: [] },
  ],
  pole: {
    end: "top",
    point: [0, 12, 0],
    source: {
      station: 12,
      adjacent: 10,
      axis: { at: () => ({ origin: [0, 12, 0], u: [1, 0, 0], v: [0, 0, 1] }) },
      point: [0, 12, 0],
      boundary: "",
      scalar: "",
    },
  },
};

describe("jet", () => {
  test("reads no cap jet inside the layers or past the retained source", () => {
    assert.deepEqual(jet(chain, 5), { success: true, value: null });
    assert.deepEqual(jet(chain, 13), { success: true, value: null });
  });

  test("refuses the collapsed pole itself before reading any native view", () => {
    const result: ReturnType<typeof jet> = jet(chain, 12);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.reason, "The collapsed original pole has no regular physical2 chart.");
  });
});
