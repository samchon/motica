import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieCompilePerformShotCameras } from "@automovie/interface";

import { deliveryFrameRate } from "./deliveryFrameRate";

describe("deliveryFrameRate", (): void => {
  test("no format or no fps gives no rate and no fault", (): void => {
    for (const format of [undefined, {}] as IAutoMovieCompilePerformShotCameras.IProps["frameFormat"][]) {
      assert.deepEqual(deliveryFrameRate(format), { success: true, value: undefined });
    }
  });

  test("resolves an integral rate", (): void => {
    assert.deepEqual(deliveryFrameRate({ width: 1, height: 1, fps: 24 }), {
      success: true, value: { numerator: 24, denominator: 1 },
    });
  });

  test("an unresolvable rate is a range fault on fps", (): void => {
    const result: ReturnType<typeof deliveryFrameRate> = deliveryFrameRate({ width: 1, height: 1, fps: -1 });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    const error = result.errors[0]!;
    assert.deepEqual([error.kind, error.path, error.value], ["range", "$input.frameFormat.fps", -1]);
  });

  test("locates each invalid term of the delivery clock", (): void => {
    const result: ReturnType<typeof deliveryFrameRate> = deliveryFrameRate({
      width: 1,
      height: 1,
      fps: 24,
      frameRate: { numerator: 0, denominator: -1 },
    });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map(({ path, value }) => [path, value]), [
      ["$input.frameFormat.frameRate.numerator", 0],
      ["$input.frameFormat.frameRate.denominator", -1],
    ]);
  });
});
