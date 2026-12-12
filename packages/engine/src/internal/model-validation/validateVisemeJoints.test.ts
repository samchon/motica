import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieSkinJoint,
  AutoMovieViseme,
  IAutoMovieVisemeJoint,
} from "@automovie/interface";

import { HELPER_TEST_SKELETON } from "../test/helper-joints/HELPER_TEST_SKELETON";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { validateVisemeJoints } from "./validateVisemeJoints";

function binding(
  viseme: string,
  joint: string,
  change: Partial<IAutoMovieVisemeJoint> = {},
): IAutoMovieVisemeJoint {
  return {
    viseme: viseme as AutoMovieViseme,
    joint: joint as AutoMovieSkinJoint,
    flexion: 10,
    abduction: 0,
    twist: 0,
    ...change,
  };
}

function paths(bindings: IAutoMovieVisemeJoint[]): string[] {
  const out = new AutoMovieEngineViolationCollector();
  validateVisemeJoints(bindings, HELPER_TEST_SKELETON, "$visemes", out);
  return out.items.map((item) => item.path);
}

describe("validateVisemeJoints", (): void => {
  test("admits visemes on bones and helpers, and a slide on a helper", (): void => {
    assert.deepEqual(
      paths([
        binding("aa", "jaw"),
        binding("TH", "tongueRoot", { translation: { x: 0.004, y: 0, z: 0 } }),
        binding("TH", "jaw"),
      ]),
      [],
    );
  });

  test("refuses an unknown viseme, sil, an undeclared joint and a repeated pair", (): void => {
    assert.deepEqual(paths([binding("ah", "jaw")]), ["$visemes[0].viseme"]);
    assert.deepEqual(paths([binding("sil", "jaw")]), ["$visemes[0].viseme"]);
    assert.deepEqual(paths([binding("aa", "chin")]), ["$visemes[0].joint"]);
    assert.deepEqual(paths([binding("aa", "jaw"), binding("aa", "jaw")]), ["$visemes[1]"]);
  });

  test("refuses a non-finite angle and any slide of a humanoid bone", (): void => {
    assert.deepEqual(paths([binding("aa", "jaw", { flexion: Number.NaN })]), ["$visemes[0].flexion"]);
    assert.deepEqual(paths([binding("aa", "jaw", { translation: { x: 0, y: 0, z: 0.001 } })]), ["$visemes[0].translation"]);
  });
});
