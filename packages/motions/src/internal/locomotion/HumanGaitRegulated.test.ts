import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { HumanGaitRegulated } from "./HumanGaitRegulated";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

const TO = { x: 0, y: 0, z: 3.048 };
const CONTEXT: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject"> = { subject: "walker", offset: 0 };

describe("HumanGaitRegulated", () => {
  test("marches TC 3-21.5 quick time on a 30-inch pace without a regulation", () => {
    assert.deepEqual(requireMotionValue(HumanGaitRegulated(CONTEXT, { to: TO })), { cadence: 120, step: 0.762 });
  });

  test("reads the regulation's named time, or its first", () => {
    assert.deepEqual(requireMotionValue(HumanGaitRegulated(CONTEXT, { to: TO, regulation: "british1792" })), {
      cadence: 75,
      step: 0.762,
    });
    assert.deepEqual(requireMotionValue(HumanGaitRegulated(CONTEXT, { to: TO, regulation: "british1792", time: "quickest" })), {
      cadence: 120,
      step: 0.762,
    });
    assert.deepEqual(requireMotionValue(HumanGaitRegulated(CONTEXT, { to: TO, regulation: "french1791", time: "accelerated" })), {
      cadence: 100,
      step: 0.65,
    });
    assert.deepEqual(requireMotionValue(HumanGaitRegulated(CONTEXT, { to: TO, regulation: "us2021", time: "double" })), {
      cadence: 180,
      step: 0.762,
    });
  });

  test("refuses a time the regulation does not prescribe, naming those it does", () => {
    const result: ReturnType<typeof HumanGaitRegulated> = HumanGaitRegulated(CONTEXT, { to: TO, regulation: "french1791", time: "quick" });
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    const [refused] = result.errors;
    assert.ok(refused);
    assert.deepEqual(
      [refused.axis, refused.value, refused.feasible],
      ["time", "quick", { kind: "alternatives", values: ["ordinary", "accelerated"] }],
    );
  });
});
