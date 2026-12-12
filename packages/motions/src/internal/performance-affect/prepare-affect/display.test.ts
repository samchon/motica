import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanPreparedJoint } from "@automovie/interface";


import { display } from "./display";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

test("keys each pulse's bones as additive tracks over the display", () => {
  const tracks: readonly IAutoMovieMotionHumanPreparedJoint[] = requireMotionValue(display({ kind: "yawn", time: 3 }));
  assert.deepEqual(
    tracks.map(({ bone, blend, start, end }) => [bone, blend, start, end]),
    [
      ["jaw", "add", 3, 9],
      ["head", "add", 3, 9],
      ["chest", "add", 3, 9],
    ],
  );
  for (const track of tracks) assert.deepEqual(track.angles.times, [3, 3 + 0.4 * 6, 9]);
});

test("scales every key by the amplitude", () => {
  const once: readonly IAutoMovieMotionHumanPreparedJoint[] = requireMotionValue(display({ kind: "sigh", time: 0 }));
  const twice: readonly IAutoMovieMotionHumanPreparedJoint[] = requireMotionValue(display({ kind: "sigh", time: 0, amplitude: 2 }));
  assert.equal(once.length, twice.length);
  once.forEach((track, i) =>
    assert.deepEqual(
      twice[i]!.angles.coefficients,
      track.angles.coefficients.map((value: number): number => 2 * value),
    ),
  );
});

test("stretches a display to its given duration", () => {
  const [track] = requireMotionValue(display({ kind: "yawn", time: 1, duration: 10 }));
  assert.deepEqual(track!.angles.times, [1, 1 + 0.4 * 10, 11]);
});

test("refuses a sneeze too short for its burst and admits one just longer", () => {
  assert.equal(display({ kind: "sneeze", time: 0, duration: 0.3 }).success, false);
  assert.ok(requireMotionValue(display({ kind: "sneeze", time: 0, duration: 0.34 })).length > 0);
});

test("draws the same keys for the same seed and other keys for another", () => {
  function coefficients(seed: string): IAutoMovieMotionHumanPreparedJoint["angles"]["coefficients"][] {
    return requireMotionValue(display({ kind: "sob", time: 0, seed })).map(
      ({ angles }: IAutoMovieMotionHumanPreparedJoint): IAutoMovieMotionHumanPreparedJoint["angles"]["coefficients"] => angles.coefficients,
    );
  }
  assert.deepEqual(coefficients("a"), coefficients("a"));
  assert.notDeepEqual(coefficients("a"), coefficients("b"));
});
