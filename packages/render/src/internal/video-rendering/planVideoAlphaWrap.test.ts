import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { planVideoAlphaWrap } from "./planVideoAlphaWrap";
import { requireVideoValue } from "../test/requireVideoValue";

describe("planVideoAlphaWrap", (): void => {
  test("copies the beauty PNG frames into a silent, bit-exact QuickTime wrapper", (): void => {
    assert.deepEqual(
      requireVideoValue(planVideoAlphaWrap({ frameDir: "frames", outputPath: "out.mov", frameRate: { numerator: 30_000, denominator: 1001 }, frameCount: 10 })),
      [
        "-y", "-v", "error",
        "-framerate", "30000/1001",
        "-i", "frames/frame_%05d.png",
        "-frames:v", "10",
        "-map", "0:v:0",
        "-c:v", "copy",
        "-an",
        "-map_metadata", "-1",
        "-fflags", "+bitexact",
        "-flags:v", "+bitexact",
        "out.mov",
      ],
    );
  });

  test("refuses a wrap without frames", (): void => {
    const result: ReturnType<typeof planVideoAlphaWrap> = planVideoAlphaWrap({ frameDir: "frames", outputPath: "out.mov", frameRate: { numerator: 30, denominator: 1 }, frameCount: 0 });
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.path, "$input.frameCount");
    assert.equal(result.errors[0]?.reason, "An alpha wrap needs a positive whole number of frames, not 0");
  });
});
