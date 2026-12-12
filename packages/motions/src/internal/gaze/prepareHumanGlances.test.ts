import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineRandom } from "@automovie/engine";

import { planGlances } from "./planGlances";
import { prepareHumanGlances } from "./prepareHumanGlances";
import { readMotionFinding } from "../test/motions/readMotionFinding";

const random = AutoMovieEngineRandom.createRandom(AutoMovieEngineRandom.deriveSeed("human-glances"));
const props = (start: number) => ({
  subject: "a",
  turns: [{ speaker: "b", start, end: start + 2 }],
  partner: (): string => "b",
  random,
  eyes: 1.6,
});

test("plans the glances of turns that start on the film", () => {
  assert.deepEqual(prepareHumanGlances(props(0.5)), planGlances(props(0.5), "independent"));
});

test("refuses a turn that starts before the film on its start", () => {
  assert.equal(readMotionFinding(prepareHumanGlances(props(-0.5))).path, "turns.start");
});
