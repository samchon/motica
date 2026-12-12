import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieExpression } from "@automovie/interface";

import { expressionChannelWeights } from "./expressionChannelWeights";

describe("expressionChannelWeights", (): void => {
  test("reads no channel without an expression or for the neutral preset", (): void => {
    assert.equal(expressionChannelWeights(null).size, 0);
    assert.equal(expressionChannelWeights({ preset: "neutral", intensity: 1, blendshapes: null }).size, 0);
  });

  test("raises the preset's own channel to the clamped intensity", (): void => {
    assert.equal(expressionChannelWeights({ preset: "happy", intensity: 0.4, blendshapes: null }).get("happy"), 0.4);
    assert.equal(expressionChannelWeights({ preset: "happy", intensity: 3, blendshapes: null }).get("happy"), 1);
  });

  test("lets an authored blendshape replace a preset channel with its clamped weight", (): void => {
    const expression: IAutoMovieExpression = {
      preset: "happy",
      intensity: 1,
      blendshapes: [
        { channel: "mouthSmileLeft", weight: 0.25 },
        { channel: "jawOpen", weight: -1 },
      ],
    };
    const weights: Map<string, number> = expressionChannelWeights(expression);
    assert.equal(weights.get("mouthSmileLeft"), 0.25);
    assert.equal(weights.get("jawOpen"), 0);
  });
});
