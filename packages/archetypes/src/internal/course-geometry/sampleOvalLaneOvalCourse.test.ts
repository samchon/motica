import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { requireArchetypeFinding } from "../test/archetypes/requireArchetypeFinding";
import { sampleOvalLaneOvalCourse } from "./sampleOvalLaneOvalCourse";

const COURSE: Parameters<typeof sampleOvalLaneOvalCourse>[1] = {
  centre: { x: 0, y: 1, z: 0 },
  heading: 0,
  straight: 6,
  radius: 2,
};
const SPEED: Parameters<typeof sampleOvalLaneOvalCourse>[5] = { minimum: 1, maximum: 3 };

describe("sampled oval lane", (): void => {
  test("includes the constant-pace mark at its exact terminal time", (): void => {
    const track: AutoMovieArchetypeTrajectory.ISample[] = requireArchetypeFixture(sampleOvalLaneOvalCourse(
      "runner",
      COURSE,
      [
        { distance: 0, offset: 0, speed: 2 },
        { distance: 4, offset: 0, speed: 2 },
      ],
      5,
      0.75,
      SPEED,
    ));
    assert.deepEqual(track.map(({ time }) => time), [5, 5.75, 6.5, 7]);
    [-3, -1.5, 0, 1].forEach((z, index) => {
      const point = track[index];
      assert(point !== undefined, `sample ${index}`);
      assert.equal(point.y, 1);
      assert(Math.hypot(point.x + 2, point.z - z) <= 1e-12);
    });
  });

  test("compares the outboard turn's ground speed against the authored range", (): void => {
    // A radius-three lane covers one and a half times the radius-two rail.
    const first = { distance: 6, offset: 1, speed: 2 };
    const marks = [first, { distance: 7, offset: 1, speed: 2 }];
    assert.equal(
      requireArchetypeFixture(sampleOvalLaneOvalCourse("runner", COURSE, marks, 0, 0.5, SPEED)).at(-1)?.time,
      0.5,
    );
    const refused: ReturnType<typeof requireArchetypeFinding> = requireArchetypeFinding(
      sampleOvalLaneOvalCourse(
        "runner",
        COURSE,
        [first, { distance: 7, offset: 1, speed: 2.125 }],
        0,
        0.5,
        SPEED,
      ),
    );
    assert.deepEqual([refused.axis, refused.feasible], [
      "marks[1]", { kind: "range", minimum: 1, maximum: 2, unit: "m/s" },
    ]);
  });
});
