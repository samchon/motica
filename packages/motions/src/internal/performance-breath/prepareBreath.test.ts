import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanLayer } from "@automovie/interface";

import { standingPerformanceState } from "../test/motions/standingPerformanceState";

import { prepareBreath } from "./prepareBreath";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("adds the tidal angles to the trunk and shoulder girdles over the window", async () => {
  const { context } = await standingPerformanceState();
  const layer: IAutoMovieMotionHumanLayer = requireMotionValue(prepareBreath({ rate: 15 }));
  assert.equal(layer.name, "breath");
  assert.deepEqual(layer.channels, ["trunk"]);
  const part = layer.prepare({ ...context, actions: () => [] }, { start: 2, end: 9 });
  assert.deepEqual(
    part.tracks.map((track) => (track.type === "joint" ? [track.bone, track.blend, track.start, track.end] : [])),
    [
      ["chest", "add", 2, 9],
      ["upperChest", "add", 2, 9],
      ["spine", "add", 2, 9],
      ["leftShoulder", "add", 2, 9],
      ["rightShoulder", "add", 2, 9],
    ],
  );
});

test("replays the same breathing for the same performer's streams", async () => {
  const { context } = await standingPerformanceState();
  const layer: IAutoMovieMotionHumanLayer = requireMotionValue(prepareBreath());
  const read = () => layer.prepare({ ...context, actions: () => [] }, { start: 0, end: 20 });
  assert.deepEqual(read(), read());
});

test("refuses a rate at or below zero and an exertion level outside 0 to 1", () => {
  const invalid: ReturnType<typeof prepareBreath> = prepareBreath({
    rate: 0,
    exertion: [{ level: 2, end: 1, start: 2, recovery: 0 }],
  });
  assert.ok(!invalid.success);
  assert.equal(invalid.value, null);
  assert.deepEqual(invalid.errors.map(({ axis, value }: IAutoMovieMotionError): unknown[] => [axis, value]), [
    ["exertion.level", 2],
    ["exertion.recovery", 0],
    ["exertion.end", 1],
    ["rate", 0],
  ]);
  assert.equal(requireMotionValue(prepareBreath({ rate: 0.1 })).name, "breath");
});
