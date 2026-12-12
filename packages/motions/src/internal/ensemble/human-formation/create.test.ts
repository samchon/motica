import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanFormation } from "@automovie/interface";


import { create } from "./create";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

const spacing = { lateral: 1, depth: 1 };
const frame = { kind: "fixed" as const, at: { x: 0, y: 0, z: 0 }, heading: 0 };

function refusedOn(result: ReturnType<typeof create>, axis: string): void {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]!.kind, "parameter");
  assert.equal(result.errors[0]!.axis, axis);
}

describe("create", () => {
  test("returns the same formation when every block can place its members", () => {
    const formation: IAutoMovieMotionHumanFormation = {
      frame,
      blocks: [{ layout: { kind: "line", ranks: 2, files: 2, spacing }, count: 4 }],
    };
    assert.equal(requireMotionValue(create(formation)).formation, formation);
  });

  test("refuses a formation without a block", () => {
    refusedOn(create({ frame, blocks: [] }), "blocks");
  });

  test("refuses the first block holding none or more than its layout seats, naming it", () => {
    for (const count of [0, 5])
      refusedOn(
        create({
          frame,
          blocks: [
            { layout: { kind: "arc", radius: 2, arcDegrees: 90 }, count: 2 },
            { layout: { kind: "line", ranks: 2, files: 2, spacing }, count },
          ],
        }),
        "blocks[1].count",
      );
  });
});
