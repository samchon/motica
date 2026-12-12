import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { oscillatorPrepareSupport } from "./oscillatorPrepareSupport";

describe("oscillatorPrepareSupport", () => {
  const w: number = 2 * Math.PI * 2;
  const settled: number = 9.8 / (w * w);

  test("compresses as 1 + (e·ωt − 1)·e^−ωt of the static depth and peaks at its maximum", () => {
    const excess: number = 2;
    const speed: number = (1 + excess) * (9.8 / w);
    const result = oscillatorPrepareSupport({ frequency: 2, speed, acceleration: 9.8, travel: 1 });
    assert.ok(result.success);
    assert.ok(nclose(result.value.settledDepth, settled, 1e-16));
    let highest: number = 0;
    for (let i: number = 0; i <= 400; ++i) {
      const t: number = i / 400;
      const s: number = w * t;
      const depth: number = result.value.at(t).depth;
      assert.ok(nclose(depth, settled * (1 + (excess * s - 1) * Math.exp(-s)), 1e-15), `${t}`);
      highest = Math.max(highest, depth);
    }
    assert.ok(highest <= result.value.peak && nclose(highest, result.value.peak, 1e-6));
    assert.deepEqual(result.value.at(Infinity), { depth: settled, speed: 0 });
    assert.ok(nclose(result.value.at(0).speed, speed, 1e-15));
  });

  test("settles without overshoot from a slow arrival", () => {
    const result = oscillatorPrepareSupport({ frequency: 2, speed: 0.5 * (9.8 / w), acceleration: 9.8, travel: 1 });
    assert.ok(result.success);
    assert.equal(result.value.peak, settled);
  });

  test("refuses bad parameters, too little travel and a lift-off rebound", () => {
    const speed: number = 30 * (9.8 / w);
    const cases = [
      {
        input: { frequency: 0, speed: 1, acceleration: 9.8, travel: 1 },
        finding: ["parameter", "$input.frequency", 0],
      },
      {
        input: { frequency: 2, speed: 3, acceleration: 9.8, travel: settled },
        finding: ["travel", "$input.travel", settled],
      },
      {
        input: { frequency: 2, speed, acceleration: 9.8, travel: 100 },
        finding: ["separation", "$input.speed", speed],
      },
    ] as const;
    for (const { input, finding } of cases) {
      const refused: ReturnType<typeof oscillatorPrepareSupport> = oscillatorPrepareSupport(input);
      assert.ok(!refused.success);
      assert.equal(refused.value, null);
      assert.deepEqual(refused.errors.map(({ cause, path, value }) => [cause, path, value]), [finding]);
    }
  });
});
