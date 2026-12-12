import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanLayer } from "@automovie/interface";

import { standingPerformanceState } from "../test/motions/standingPerformanceState";

import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareAffect } from "./prepareAffect";

test("lays every display's tracks on the head and trunk channels", async () => {
  const { context } = await standingPerformanceState();
  const layer: IAutoMovieMotionHumanLayer = requireMotionValue(prepareAffect([
    { kind: "yawn", time: 0 },
    { kind: "gasp", time: 7 },
  ]));
  assert.equal(layer.name, "affect");
  assert.deepEqual(layer.channels, ["head", "trunk"]);
  // A yawn moves three bones and a gasp four.
  const part = layer.prepare({ ...context, actions: () => [] }, { start: 0, end: 10 });
  assert.equal(part.tracks.length, 3 + 4);
});

test("refuses a display that cannot fit when the layer is made", () => {
  const invalid: ReturnType<typeof prepareAffect> = prepareAffect([{ kind: "gasp", time: 0, duration: 0.1 }]);
  assert.ok(!invalid.success);
  assert.equal(invalid.value, null);
  assert.equal(invalid.errors[0]?.axis, "duration");
});

test("retains the independent display and locates each refused duration", async () => {
  const { context } = await standingPerformanceState();
  const partial: ReturnType<typeof prepareAffect> = prepareAffect([
    { kind: "gasp", time: 1, duration: 0.1 },
    { kind: "yawn", time: 2 },
    { kind: "sneeze", time: 9, duration: 0.3 },
  ]);
  assert.ok(!partial.success && partial.value !== null);
  assert.deepEqual(partial.errors.map(({ location }: IAutoMovieMotionError): number | undefined => location?.filmTime), [1, 9]);
  assert.equal(partial.value.prepare({ ...context, actions: () => [] }, { start: 0, end: 10 }).tracks.length, 3);
});
