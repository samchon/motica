import type { IAutoMovieMotionManner, IAutoMovieRandom } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { resolveMotionManner } from "./resolveMotionManner";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/** A stream that draws the given value at each index. */
function stream(draws: Record<number, number>): IAutoMovieRandom {
  const random: IAutoMovieRandom = {
    seed: "fixed",
    uint32: (index: number): number => Math.floor(draws[index]! * 2 ** 32),
    block: (index: number): [number, number, number, number] => [
      random.uint32(index),
      random.uint32(index),
      random.uint32(index),
      random.uint32(index),
    ],
    float: (index: number): number => draws[index]!,
    stream: (): IAutoMovieRandom => random,
  };
  return random;
}

/** A draw of 0.5 sits at the middle of the bound and offsets nothing. */
const STILL: IAutoMovieRandom = stream({ 0: 0.5, 1: 0.5 });
const AXES = { timing: 1, path: 0 };

test("divides the tempo and the hold by the pace and leaves the size", () => {
  const fast: IAutoMovieMotionManner.IModifiers = requireMotionValue(resolveMotionManner({ pace: 2 }, STILL, AXES));
  assert.deepEqual([fast.tempo, fast.hold, fast.extent], [0.5, 0.5, 1]);
});

test("scales the extent by the intensity", () => {
  const full: number = requireMotionValue(resolveMotionManner({ intensity: 1 }, STILL, AXES)).extent;
  const half: number = requireMotionValue(resolveMotionManner({ intensity: 0.5 }, STILL, AXES)).extent;
  assert.equal(half, full / 2);
});

test("holds bound movement longer and free movement shorter than its tempo", () => {
  const at = (flow: number): IAutoMovieMotionManner.IModifiers =>
    requireMotionValue(resolveMotionManner({ effort: { flow } }, STILL, AXES));
  assert.ok(at(1).hold > at(1).tempo);
  assert.ok(at(-1).hold < at(-1).tempo);
  assert.equal(at(0).hold, at(0).tempo);
});

test("varies the tempo by draw 0 under timing skill and the extent by draw 1 under path skill", () => {
  // Only the tempo's draw is off the middle.
  const tempoOnly: IAutoMovieMotionManner.IModifiers = requireMotionValue(resolveMotionManner(
    { variation: 1 },
    stream({ 0: 0.75, 1: 0.5 }),
    AXES,
  ));
  assert.ok(tempoOnly.tempo !== 1);
  assert.equal(tempoOnly.extent, 1);
  // Without a consistency each spread follows its own skill, as the same
  // consistency stated would.
  const draws: IAutoMovieRandom = stream({ 0: 0.75, 1: 0.75 });
  const skilled: IAutoMovieMotionManner.IModifiers = requireMotionValue(resolveMotionManner({ variation: 1 }, draws, AXES));
  assert.equal(skilled.tempo, requireMotionValue(resolveMotionManner({ variation: 1, consistency: 1 }, draws, AXES)).tempo);
  assert.equal(skilled.extent, requireMotionValue(resolveMotionManner({ variation: 1, consistency: 0 }, draws, AXES)).extent);
  // A stated consistency overrides both skills.
  const stated: IAutoMovieMotionManner.IModifiers = requireMotionValue(resolveMotionManner(
    { variation: 1, consistency: 0 },
    draws,
    AXES,
  ));
  assert.ok(stated.tempo > skilled.tempo);
});

test("refuses each member outside its range on its own axis", () => {
  const cases: [IAutoMovieMotionManner, string][] = [
    [{ intensity: 0 }, "manner.intensity"],
    [{ intensity: 1.5 }, "manner.intensity"],
    [{ pace: 0 }, "manner.pace"],
    [{ consistency: -0.1 }, "manner.consistency"],
    [{ variation: 2 }, "manner.variation"],
  ];
  for (const [manner, axis] of cases)
    {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(resolveMotionManner(manner, STILL, AXES));
      assert.deepEqual([finding.kind, finding.path], ["parameter", axis]);
    }
});
