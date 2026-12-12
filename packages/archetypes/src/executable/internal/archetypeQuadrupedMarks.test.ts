import assert from "node:assert/strict";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import { describe, test } from "vitest";

import { readQuadrupedJoints } from "../../internal/quadruped-anatomy/readQuadrupedJoints";
import { archetypeCaptureRest } from "./archetypeCaptureRest";
import { archetypeQuadrupedMarks } from "./archetypeQuadrupedMarks";

describe("archetypeQuadrupedMarks", (): void => {
  const subjects: ReturnType<typeof archetypeCaptureRest> = archetypeCaptureRest();

  for (const [name, fitting] of [
    ["rest-dog", "collar-wall-1"],
    ["rest-horse", "saddle-twist"],
  ] as const) {
    test(`marks four soles and a vertical floor ruler under ${fitting} through the ${name} capture`, (): void => {
      const member = subjects[name]!().members[0]!;
      const anchor: string = `set/${member.name}`;
      const marks: ReturnType<typeof archetypeQuadrupedMarks> =
        archetypeQuadrupedMarks(member.reference);
      for (const seconds of [0, 1, 2.5, 4, 5]) {
        const sample: ReturnType<typeof member.at> = member.at(seconds);
        const observed: ReturnType<typeof marks> = marks(sample.archetype, anchor, sample.goals);
        assert.equal(observed.filter((mark): boolean => mark.kind === "rig/sole").length, 4, `${seconds} s`);
        // The ruler's two ends share x and z and its foot stands on y = 0, its top above it.
        const ruler = observed.find((mark): boolean => mark.path === `${anchor}/rig/floor/${fitting}`);
        assert.ok(ruler !== undefined && ruler.shape.type === "segments", `${seconds} s`);
        const points: readonly number[] = ruler.shape.points;
        assert.equal(points.length, 6);
        assert.equal(points[1], 0);
        assert.equal(points[0], points[3]);
        assert.equal(points[2], points[5]);
        assert.ok(points[4]! >= -1e-9, `${seconds} s`);
      }
    });

    test(`folds every ${name} limb toward the floor during the hold`, (): void => {
      const member = subjects[name]!().members[0]!;
      const joints: ReturnType<typeof readQuadrupedJoints> = readQuadrupedJoints(member.at(2.5).archetype);
      for (const [limb, [attachment, joint]] of Object.entries(joints.limbs)) {
        const proximal = AutoMovieEngineVector3.subtract(joint!, attachment!);
        assert.ok(proximal.y <= 0.2 * AutoMovieEngineVector3.length(proximal), limb);
      }
    });
  }
});
