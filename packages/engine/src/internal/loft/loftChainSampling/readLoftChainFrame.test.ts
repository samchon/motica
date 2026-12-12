import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftChain } from "@automovie/interface";

import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { readLoftChainFrame } from "./readLoftChainFrame";

describe("readLoftChainFrame", () => {
  test("reads the horizontal frame at the station between unframed layers", () => {
    const chain: IAutoMovieLoftChain = {
      name: "plain",
      order: 1,
      rule: "polar",
      samples: 4,
      layers: [0, 10].map(
        (y: number): IAutoMovieLoftChain.ILayer => ({
          y,
          coefficients: [0, 1, 0, 0, 0, 1],
          slopes: [0, 0, 0, 0, 0, 0],
        }),
      ),
    };
    assert.deepEqual(requireGeometryValue(readLoftChainFrame(chain, 3.5)), {
      origin: [0, 3.5, 0],
      u: [1, 0, 0],
      v: [0, 0, 1],
    });
  });

  test("refuses a station outside the chain", () => {
    const chain: IAutoMovieLoftChain = {
      name: "plain",
      order: 1,
      rule: "polar",
      samples: 4,
      layers: [0, 10].map(
        (y: number): IAutoMovieLoftChain.ILayer => ({
          y,
          coefficients: [0, 1, 0, 0, 0, 1],
          slopes: [0, 0, 0, 0, 0, 0],
        }),
      ),
    };
    assert.match(readGeometryRefusal(readLoftChainFrame(chain, 11)), /outside chain plain/);
  });
});
