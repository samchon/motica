import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { testAffordance } from "../../test/motions/testAffordance";
import { ORIGIN } from "../../reference-frames/ORIGIN";
import { ZERO } from "../../reference-frames/ZERO";
import { socketOf } from "./socketOf";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

const WEAR: IAutoMovieAffordance = testAffordance("wear", "socket", { x: 0.01, y: 0.02, z: -0.01 });
const HOLD: IAutoMovieAffordance = testAffordance("hold", "handle", ZERO);
const HAT: IAutoMovieMotionHumanProp = { subject: "hat", frame: ORIGIN, points: {} };

function refused(prop: IAutoMovieMotionHumanProp, values: readonly string[]): void {
  const result: ReturnType<typeof socketOf> = socketOf(prop, 3);
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  const [error]: typeof result.errors = result.errors;
  assert.ok(error !== undefined);
  assert.equal(error.kind, "affordance");
  assert.equal(error.axis, "prop");
  assert.equal(error.value, "hat");
  assert.equal(error.location?.filmTime, 3);
  assert.deepStrictEqual(error.feasible, { kind: "alternatives", values });
}

describe("socketOf", () => {
  test("reads the wear socket among the wearable's contacts", () => {
    assert.equal(requireMotionValue(socketOf({ ...HAT, affordances: [HOLD, WEAR] })), WEAR);
  });

  test("refuses a wearable without one, naming the contacts it declares", () => {
    refused({ ...HAT, affordances: [HOLD] }, ["hold"]);
    refused(HAT, []);
  });
});
