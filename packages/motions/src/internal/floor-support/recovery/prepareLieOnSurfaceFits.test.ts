import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { ILieOnSurfaceFitsBody } from "./ILieOnSurfaceFitsBody";
import { prepareLieOnSurfaceFits } from "./prepareLieOnSurfaceFits";
import { readMotionFinding } from "../../test/motions/readMotionFinding";

describe("prepareLieOnSurfaceFits", () => {
  // A 1.7 m body whose shoulder joints stand 0.4 m apart, each arm 0.05 m in radius: lying takes
  // 1.75 m by 0.6 m with a 0.05 m margin.
  const rest: (IAutoMovieVector3 | undefined)[] = [];
  rest[AutoMovieEngineBoneIndex.leftUpperArm] = { x: 0.2, y: 1.4, z: 0 };
  rest[AutoMovieEngineBoneIndex.rightUpperArm] = { x: -0.2, y: 1.4, z: 0 };
  const body: ILieOnSurfaceFitsBody = { measure: { stature: 1.7, upperArmRadius: 0.05 }, rest };
  const fits = prepareLieOnSurfaceFits(body, 0.05);
  function refused(result: ReturnType<typeof fits>, axis: string, minimum: number): void {
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.deepEqual([finding.kind, finding.axis], ["reach", axis]);
    assert.ok(finding.feasible?.kind === "range");
    assert.ok(Math.abs(finding.feasible.minimum! - minimum) <= 1e-12);
  }

  test("admits a surface a body and its margins fit on", () => {
    assert.equal(fits({ depth: 1.76, width: 0.61 }).success, true);
  });

  test("refuses a surface shorter than the body and its margin, naming the length it needs", () => {
    refused(fits({ depth: 1.74, width: 2 }), "length", 1.75);
    refused(fits({ width: 2 }), "length", 1.75);
  });

  test("refuses a surface narrower than the shoulders, their flesh and both margins", () => {
    refused(fits({ depth: 2, width: 0.59 }), "width", 0.6);
    refused(fits({ depth: 2 }), "width", 0.6);
  });
});
