import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { isStanding } from "./isStanding";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("isStanding", () => {
  const entered = (
    kind: IAutoMovieMotionHumanBase.Kind,
  ): Pick<IAutoMovieMotionHumanActionContext, "entry" | "offset"> =>
    ({ offset: 0, entry: { base: { kind }, posture: { root: { x: 0, y: 0, z: 0 } } } }) as Pick<IAutoMovieMotionHumanActionContext, "entry" | "offset">;

  test("reads standing as true and the low bases as false", () => {
    assert.equal(requireMotionValue(isStanding(entered("standing"), "crawl")), true);
    assert.equal(requireMotionValue(isStanding(entered("kneeling"), "crawl")), false);
    assert.equal(requireMotionValue(isStanding(entered("crouched"), "crawl")), false);
  });

  for (const kind of ["lying", "seated"] as const)
    test(`refuses a ${kind} entry, naming the three bases it starts from`, () => {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(isStanding(entered(kind), "inchworm"));
      assert.equal(finding.kind, "base");
      assert.equal(finding.axis, "base");
      assert.equal(finding.value, kind);
      assert.ok(finding.feasible?.kind === "alternatives");
      assert.equal(finding.feasible.values.join(), "standing,kneeling,crouched");
      assert.ok(finding.reason.startsWith("inchworm "));
    });
});
