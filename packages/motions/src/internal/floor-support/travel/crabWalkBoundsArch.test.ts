import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";

import type { ICrabWalkBoundsBones } from "./ICrabWalkBoundsBones";
import { crabWalkBoundsArch } from "./crabWalkBoundsArch";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("crabWalkBoundsArch", () => {
  const trunk = (spine: number, chest: number, upperChest: number): ICrabWalkBoundsBones => {
    const bones: ICrabWalkBoundsBones["bones"][number][] = [];
    const extend = (min: number) => ({ constraint: { flexion: { min, max: 60 }, abduction: null, twist: null } });
    bones[AutoMovieEngineBoneIndex.spine] = extend(-spine);
    bones[AutoMovieEngineBoneIndex.chest] = extend(-chest);
    bones[AutoMovieEngineBoneIndex.upperChest] = extend(-upperChest);
    return { bones };
  };

  test("shares the extension by each bone's room, summing to the whole", () => {
    // Rooms 30, 20 and 10 degrees: a 30-degree arch takes half of each.
    const joints: NonNullable<ReturnType<typeof crabWalkBoundsArch>["value"]> = requireMotionValue(crabWalkBoundsArch(trunk(30, 20, 10), 30));
    assert.deepEqual(joints, {
      spine: [-15, 0, 0],
      chest: [-10, 0, 0],
      upperChest: [-5, 0, 0],
    });
  });

  test("uses every bone's full room at the limit", () => {
    const joints: NonNullable<ReturnType<typeof crabWalkBoundsArch>["value"]> = requireMotionValue(crabWalkBoundsArch(trunk(25, 15, 0), 40));
    assert.equal(joints.spine![0], -25);
    assert.equal(joints.chest![0], -15);
    assert.equal(joints.upperChest![0], -0);
  });

  test("refuses more extension than the trunk holds, naming its room", () => {
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(crabWalkBoundsArch(trunk(30, 20, 10), 61));
    assert.equal(finding.axis, "backbend");
    assert.ok(finding.feasible?.kind === "range");
    assert.equal(finding.feasible.minimum, 0);
    assert.equal(finding.feasible.maximum, 60);
  });

  test("writes nothing for no arch on a trunk with no room", () => {
    assert.deepEqual(requireMotionValue(crabWalkBoundsArch(trunk(0, 0, 0), 0)), {});
  });
});
