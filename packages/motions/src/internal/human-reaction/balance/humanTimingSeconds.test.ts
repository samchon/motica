import assert from "node:assert/strict";
import { test } from "vitest";
import { humanTimingSeconds } from "./humanTimingSeconds";
import type { IAutoMovieMotionError } from "@automovie/interface";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

test("reads a named pause the same in every written form", (): void => {
  for (const pause of ["none", "brief", "beat", "long"] as const) {
    const named: number = requireMotionValue(humanTimingSeconds(pause));
    assert.equal(requireMotionValue(humanTimingSeconds({ type: "pause", pause })), named);
    assert.equal(requireMotionValue(humanTimingSeconds({ pause, scale: 1 })), named);
    assert.equal(requireMotionValue(humanTimingSeconds({ type: "scaledPause", pause, scale: 1 })), named);
  }
  assert.ok(
    requireMotionValue(humanTimingSeconds("none")) < requireMotionValue(humanTimingSeconds("brief")) &&
      requireMotionValue(humanTimingSeconds("brief")) < requireMotionValue(humanTimingSeconds("beat")) &&
      requireMotionValue(humanTimingSeconds("beat")) < requireMotionValue(humanTimingSeconds("long")),
  );
});

test("scales a pause within [0.5, 1.5] and refuses beyond", (): void => {
  const beat: number = requireMotionValue(humanTimingSeconds("beat"));
  assert.equal(requireMotionValue(humanTimingSeconds({ pause: "beat", scale: 0.5 })), beat * 0.5);
  assert.equal(requireMotionValue(humanTimingSeconds({ pause: "beat", scale: 1.5 })), beat * 1.5);
  for (const scale of [0.49, 1.51])
    assert.partialDeepStrictEqual(readMotionFinding(humanTimingSeconds({ pause: "beat", scale })), {
      axis: "pause.scale", value: scale, kind: "parameter",
    });
});

test("passes explicit seconds through, refusing negative or unsourced ones", (): void => {
  assert.equal(requireMotionValue(humanTimingSeconds({ seconds: 0, source: "cue" })), 0);
  assert.equal(requireMotionValue(humanTimingSeconds({ type: "seconds", seconds: 0.73, source: "cue" })), 0.73);
  assert.equal(readMotionFinding(humanTimingSeconds({ seconds: -0.01, source: "cue" })).axis, "seconds");
  assert.equal(readMotionFinding(humanTimingSeconds({ seconds: 1, source: "  " })).axis, "seconds.source");
  const result: ReturnType<typeof humanTimingSeconds> = humanTimingSeconds({ seconds: -1, source: " " });
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): string => error.axis), [
    "seconds.source", "seconds",
  ]);
});

test("reads a travel the same with or without its tag and grows with distance", (): void => {
  for (const distance of [0.1, 0.5, 1.2]) {
    assert.equal(
      requireMotionValue(humanTimingSeconds({ distance })),
      requireMotionValue(humanTimingSeconds({ type: "travel", distance })),
    );
    assert.equal(
      requireMotionValue(humanTimingSeconds({ distance, width: 0.05 })),
      requireMotionValue(humanTimingSeconds({ type: "travel", distance, width: 0.05 })),
    );
  }
  assert.ok(requireMotionValue(humanTimingSeconds({ distance: 0.2 })) < requireMotionValue(humanTimingSeconds({ distance: 1 })));
  // Reach-to-grasp time rises 0.65 ms per mm of object width (McIntosh et al. 2018).
  assert.ok(
    Math.abs(
      requireMotionValue(humanTimingSeconds({ distance: 0.5, width: 0.1 })) -
        requireMotionValue(humanTimingSeconds({ distance: 0.5, width: 0.01 })) -
        0.09 * 0.65,
    ) < 1e-12,
  );
});
