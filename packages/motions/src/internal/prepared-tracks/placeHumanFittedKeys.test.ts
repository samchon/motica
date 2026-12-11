import assert from "node:assert/strict";
import { test } from "vitest";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IHumanFittedKeyChecked } from "./IHumanFittedKeyChecked";
import type { IHumanFittedKeyPath } from "./IHumanFittedKeyPath";
import { placeHumanFittedKeys } from "./placeHumanFittedKeys";

test("refines a prepared opening without asking the fitter to place its keys", (): void => {
  const placed: ReturnType<typeof placeHumanFittedKeys<number>> = placeHumanFittedKeys<number>({
    type: "checked",
    times: [0, 1, 2],
    opening: [10, 11],
    fitResult(time: number): ReturnType<IHumanFittedKeyChecked<number>["fitResult"]> {
      return { success: true, value: 20 + time };
    },
    error: (): ReturnType<IHumanFittedKeyPath<number>["error"]> =>
      (time: number): number => time === 0.5 ? 2 : 0,
  });
  assert.ok(placed.success);
  assert.deepEqual(placed.value.times, [0, 0.5, 1, 2]);
  assert.deepEqual(placed.value.keys, [10, 20.5, 11, 22]);
});

test("fits each key once, when its second is placed, and keeps keys aligned with seconds", () => {
  const fitted: number[] = [];
  const reads: { keys: readonly string[]; times: readonly number[] }[] = [];
  const placed = requireMotionValue(placeHumanFittedKeys({
    type: "direct",
    times: [0, 1, 2],
    fit(time: number): string {
      fitted.push(time);
      return `key ${time}`;
    },
    error(keys, times) {
      reads.push({ keys: [...keys], times: [...times] });
      return (time: number): number => (time === 0.25 ? 3 : time === 1.75 ? 2 : 1);
    },
  }));

  assert.deepEqual(fitted, [0, 1, 2, 0.25, 1.75]);
  assert.deepEqual(placed.times, [0, 0.25, 1, 1.75, 2]);
  assert.deepEqual(placed.keys, placed.times.map((time: number): string => `key ${time}`));
  assert.deepEqual(reads.at(-1), { keys: placed.keys, times: placed.times });
});

test("refuses an unsplittable miss before fitting any second of that round", () => {
  const fitted: number[] = [];
  const placed = placeHumanFittedKeys({
    type: "direct",
    times: [0, 0.003, 1],
    fit(time: number): number {
      fitted.push(time);
      return time;
    },
    // The narrow first interval misses most; the wide second one could split.
    error: () => (time: number): number => (time === 0.0015 ? 3 : time > 0.2 && time < 0.3 ? 2 : 1),
  });
  assert.ok(!placed.success && placed.value === null);
  assert.equal(placed.errors[0]?.value, 0.0015);
  assert.deepEqual(fitted, [0, 0.003, 1]);
});

test("returns the last fitted interval when a later key cannot be fitted", () => {
  const failed = refuseHumanMotion({
    kind: "reach", axis: "foot", value: 0.15,
    reason: "the ankle misses the authored target", fix: "move the ankle target within reach",
  }, 2);
  const fitted: number[] = [];
  const placed = placeHumanFittedKeys<number>({
    type: "checked",
    times: [0, 1, 2, 3],
    fitResult(time) {
      fitted.push(time);
      return time === 2 ? failed : { success: true, value: time };
    },
    error: () => () => 1,
  });
  assert.ok(!placed.success && placed.value !== null);
  assert.equal(placed.errors[0], failed.errors[0]);
  assert.deepEqual(placed.value, { times: [0, 1], keys: [0, 1] });
  assert.deepEqual(fitted, [0, 1, 2]);
});

test("retains only verified intervals before a failed path observation", (): void => {
  const denied: ReturnType<typeof refuseHumanMotion> = refuseHumanMotion({
    kind: "participant", axis: "target", value: "partner",
    reason: "the target leaves the scene", fix: "shorten the path",
  }, 1.5);
  const placed: ReturnType<typeof placeHumanFittedKeys<number>> = placeHumanFittedKeys<number>({
    type: "direct",
    times: [0, 1, 2],
    fit: (time: number): number => time,
    error: (): ReturnType<IHumanFittedKeyPath<number>["error"]> => ({
      success: true,
      value: (time: number): number | typeof denied => time === 1.5 ? denied : 0,
    }),
  });
  assert.ok(!placed.success && placed.value !== null);
  assert.equal(placed.errors[0], denied.errors[0]);
  assert.deepEqual(placed.value.times, [0, 1]);
  assert.deepEqual(placed.value.keys, [0, 1]);
});

test("retains a later fit refusal and a failed check of the shortened curve in order", (): void => {
  const end: ReturnType<typeof refuseHumanMotion> = refuseHumanMotion({
    kind: "reach", axis: "foot", value: 3,
    reason: "the ankle cannot meet the mark", fix: "move the mark closer",
  }, 3);
  const interior: ReturnType<typeof refuseHumanMotion> = refuseHumanMotion({
    kind: "participant", axis: "target", value: "partner",
    reason: "the partner left before this interval", fix: "end the reach earlier",
  }, 1.5);
  const placed: ReturnType<typeof placeHumanFittedKeys<number>> = placeHumanFittedKeys<number>({
    type: "checked",
    times: [0, 1, 2, 3],
    fitResult(time: number): ReturnType<IHumanFittedKeyChecked<number>["fitResult"]> {
      return time === 3 ? end : { success: true, value: time };
    },
    error: (): ReturnType<IHumanFittedKeyPath<number>["error"]> =>
      (time: number): number | typeof interior => time === 1.5 ? interior : 0,
  });
  assert.equal(placed.success, false);
  assert.deepEqual(placed.value, { times: [0, 1], keys: [0, 1] });
  assert.deepEqual(placed.errors, [...end.errors, ...interior.errors]);
});
