import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { DOG_BODY_MEASURES } from "./DOG_BODY_MEASURES";
import { HORSE_BODY } from "./HORSE_BODY";
import { buildDogBody } from "./buildDogBody";
import { posedQuadrupedBarrel } from "./posedQuadrupedBarrel";
import { rigQuadrupedBodyArchetype } from "./rigQuadrupedBodyArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(a: IAutoMovieVector3, b: IAutoMovieVector3, tolerance: number): boolean {
  return AutoMovieEngineVector3.distance(a, b) <= tolerance;
}

describe("rigQuadrupedBodyArchetype", (): void => {
  const h: number = 1.6;
  const girth: number = 1.9;
  const rig = rigQuadrupedBodyArchetype(HORSE_BODY, { withersHeight: h, girth });

  test("lays the trunk, back, neck, poll and nose at their shares of the withers height", (): void => {
    const head = HORSE_BODY.head;
    assert.ok(Math.abs(rig.trunk - HORSE_BODY.lengths.trunk * h) <= 1e-12);
    assert.ok(Math.abs(rig.back - HORSE_BODY.back * h) <= 1e-12);
    assert.ok(near(rig.neck, { x: 0, y: rig.back - HORSE_BODY.neck.root * h, z: rig.trunk / 2 }, 1e-12));
    assert.ok(near(rig.crest, { x: 0, y: rig.neck.y + HORSE_BODY.neck.radius * h, z: rig.neck.z }, 1e-12));
    const poll: IAutoMovieVector3 = { x: 0, y: rig.back + head.poll.rise * h, z: rig.trunk / 2 + head.poll.ahead * h };
    assert.ok(near(rig.poll, poll, 1e-12));
    assert.ok(near(rig.nose, { x: 0, y: poll.y - head.nose.drop * h, z: poll.z + head.nose.ahead * h }, 1e-12));
    assert.ok(near(rig.mouth, { x: 0, y: rig.nose.y + head.mouth * h, z: rig.nose.z - head.mouth * h }, 1e-12));
  });

  test("rounds the quarters to the buttock and docks the tail on their surface", (): void => {
    assert.ok(Math.abs(rig.quarters.z - (rig.buttock.z + rig.barrel.halfDepth)) <= 1e-12);
    const dock: number = HORSE_BODY.tail.dock * rig.barrel.halfDepth;
    assert.ok(near(rig.dock, { x: 0, y: rig.quarters.y + dock, z: rig.quarters.z - dock }, 1e-12));
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Builds the stock pet dog and reads the hindquarters collider and coat vertices in their model frame.
   * @evidence contracts/development/testing.md#independent-expectations The cap reaches the measured rump landmark, its shoulder stays rearward of the trunk join, and the tail retains the measured cohort height.
   */
  test("fits the stock dog's rump cap behind the trunk on both coat and collider", (): void => {
    const dog = requireArchetypeFixture(AutoMovieArchetypeDog.create({ ...AutoMovieArchetypeDog.REFERENCE, cohort: "pet", tempo: 0 }));
    const body = buildDogBody("pet");
    const rest = rigQuadrupedBodyArchetype(body, dog.dimensions);
    const rump = posedQuadrupedBarrel(dog, "hindquarters");
    assert.ok(rump.to.z < rump.from.z);
    assert.ok(rump.capDepth! < rump.section.halfDepth);
    assert.ok(Math.abs(rest.dock.y - DOG_BODY_MEASURES.pet.tailBase / 100) <= 1e-12);
    const local: IAutoMovieVector3 = { x: 0, y: rump.length / 2 + rump.capDepth!, z: 0 };
    assert.ok(near(AutoMovieArchetypeFrame.point(rump.frame, local), rest.buttock, 1e-12));
    for (const id of ["hindquarters", "skin"] as const) {
      const part = dog.parts.find((candidate) => candidate.id === id);
      assert.ok(part !== undefined && part.geometry.type === "mesh" && part.transform !== null);
      const { positions } = part.geometry.mesh;
      assert.ok(positions.some((_position, index) => index % 3 === 0 && near(
        AutoMovieArchetypeFrame.point(part.transform!, {
          x: positions[index]!, y: positions[index + 1]!, z: positions[index + 2]!,
        }),
        rest.buttock,
        1e-12,
      )), `${id} reaches the rump landmark`);
    }
  });

  test("mirrors the right limbs onto the left across the median plane", (): void => {
    for (const [left, right] of [
      ["leftFore", "rightFore"],
      ["leftHind", "rightHind"],
    ] satisfies [AutoMovieArchetypeQuadrupedBody.Limb, AutoMovieArchetypeQuadrupedBody.Limb][])
      rig.limbs[left].forEach((joint: IAutoMovieVector3, k: number): void => {
        const other: IAutoMovieVector3 | undefined = rig.limbs[right][k];
        assert.ok(other !== undefined && near(joint, { x: -other.x, y: other.y, z: other.z }, 1e-12), `${left} ${k}`);
        assert.ok(joint.x > 0, `${left} ${k}`);
      });
  });

  test("scales every landmark with the withers height and girth together", (): void => {
    const double = rigQuadrupedBodyArchetype(HORSE_BODY, { withersHeight: 2 * h, girth: 2 * girth });
    const landmarks: readonly ("neck" | "crest" | "poll" | "nose" | "mouth" | "buttock" | "quarters" | "dock")[] = [
      "neck",
      "crest",
      "poll",
      "nose",
      "mouth",
      "buttock",
      "quarters",
      "dock",
    ];
    for (const key of landmarks)
      assert.ok(near(double[key], AutoMovieEngineVector3.scale(rig[key], 2), 1e-9), key);
    for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS)
      rig.limbs[limb].forEach((joint: IAutoMovieVector3, k: number): void => {
        const scaled: IAutoMovieVector3 | undefined = double.limbs[limb][k];
        assert.ok(scaled !== undefined && near(scaled, AutoMovieEngineVector3.scale(joint, 2), 1e-9), `${limb} ${k}`);
      });
  });
});
