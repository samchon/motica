import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { defaultsOverride } from "./defaultsOverride";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

test("defaultsOverride records each override as an overridden, cited use in the entry's unit", async () => {
  const body: IAutoMovieMotionHumanBody = await BODY;
  const part: NonNullable<ReturnType<typeof defaultsOverride>["value"]> = requireMotionValue(defaultsOverride(motionActionContext(body, {}), {
    overrides: [
      { key: "drive.swing", value: 1.4, citation: "measured door" },
      { key: "step.length", value: 0.6, citation: "measured stride" },
    ],
  }));
  assert.deepEqual(part.defaults, [
    { key: "drive.swing", value: 1.4, unit: "s", source: { type: "cited", citation: "measured door" }, overridden: true },
    { key: "step.length", value: 0.6, unit: "m", source: { type: "cited", citation: "measured stride" }, overridden: true },
  ]);
});

test("defaultsOverride refuses a blank citation and a key overridden twice, naming the index", async () => {
  const body: IAutoMovieMotionHumanBody = await BODY;
  const blank: ReturnType<typeof defaultsOverride> = defaultsOverride(motionActionContext(body, {}), {
    overrides: [{ key: "drive.swing", value: 1, citation: "  " }],
  });
  assert.ok(!blank.success);
  assert.equal(blank.value, null);
  assert.equal(blank.errors[0]?.axis, "overrides[0].citation");
  const duplicate: ReturnType<typeof defaultsOverride> = defaultsOverride(motionActionContext(body, {}), {
    overrides: [
      { key: "drive.swing", value: 1, citation: "a" },
      { key: "drive.swing", value: 2, citation: "b" },
    ],
  });
  assert.ok(!duplicate.success);
  assert.equal(duplicate.value, null);
  assert.equal(duplicate.errors[0]?.axis, "overrides[1].key");
});
