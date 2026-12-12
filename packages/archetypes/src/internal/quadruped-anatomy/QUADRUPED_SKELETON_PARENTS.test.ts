import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeQuadrupedSkeleton } from "../../animals/AutoMovieArchetypeQuadrupedSkeleton";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { QUADRUPED_SKELETON_PARENTS } from "./QUADRUPED_SKELETON_PARENTS";

describe("QUADRUPED_SKELETON_PARENTS", (): void => {
  test("reaches the trunk from every skeleton bone without a cycle", (): void => {
    const bones: readonly AutoMovieArchetypeQuadrupedBody.Bone[] = AutoMovieArchetypeQuadrupedSkeleton.BONES;
    for (const bone of bones) {
      let current: AutoMovieArchetypeQuadrupedBody.Bone | null = bone;
      let steps: number = 0;
      while (current !== null && current !== "trunk") {
        current = QUADRUPED_SKELETON_PARENTS[current];
        assert.ok(++steps <= bones.length, `${bone} cycles`);
      }
      assert.equal(current, "trunk");
    }
  });
});
