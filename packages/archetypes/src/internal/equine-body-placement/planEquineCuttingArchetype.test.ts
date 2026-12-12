import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeEquineCutting } from "../../animals/AutoMovieArchetypeEquineCutting";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { speciesQuadrupedArchetype } from "../quadruped-anatomy/speciesQuadrupedArchetype";
import { planEquineCuttingArchetype } from "./planEquineCuttingArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("planEquineCuttingArchetype", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "saddle" }, 75));
  const species = speciesQuadrupedArchetype(horse);
  const height: number | undefined = horse.dimensions.withersHeight;
  assert.ok(height !== undefined, "withers height");
  const withers: number = height;
  const cut: AutoMovieArchetypeEquineCutting.ICut = { reaction: 0.5, offset: 1, herd: 5 };
  const cow = [
    { time: 0, x: 0, z: 2 },
    { time: 1, x: 1, z: 2 },
    { time: 2, x: 2, z: 2 },
  ];

  test("mirrors each cow mark a reaction later, offset away from the herd's line", (): void => {
    assert.deepEqual(requireArchetypeFixture(planEquineCuttingArchetype(species, withers, cow, cut)), [
      { time: 0.5, x: 0, z: 3 },
      { time: 1.5, x: 1, z: 3 },
      { time: 2.5, x: 2, z: 3 },
    ]);
  });

  test("offsets toward the open side whichever side the herd is on", (): void => {
    const marks = requireArchetypeFixture(planEquineCuttingArchetype(species, withers, cow, { ...cut, herd: -5 }));
    for (const mark of marks) assert.equal(mark.z, 1);
  });

  test("admits reversals the reaction apart", (): void => {
    const turning = [
      { time: 0, x: 0, z: 2 },
      { time: 1, x: 1, z: 2 },
      { time: 2, x: 0, z: 2 },
      { time: 3, x: 1, z: 2 },
    ];
    assert.equal(requireArchetypeFixture(planEquineCuttingArchetype(species, withers, turning, cut)).length, 4);
  });

  test("refuses an empty reaction or offset, a lone mark, the herd's line crossed, and an outrun gait", (): void => {
    const cases: [readonly { time: number; x: number; z: number }[], AutoMovieArchetypeEquineCutting.ICut][] = [
      [cow, { ...cut, reaction: 0 }],
      [cow, { ...cut, offset: 0 }],
      [cow.slice(0, 1), cut],
      [cow, { ...cut, herd: 2.5 }],
      [
        [
          { time: 0, x: 0, z: 2 },
          { time: 1, x: 100, z: 2 },
        ],
        cut,
      ],
    ];
    for (const [marks, each] of cases) {
      const result = planEquineCuttingArchetype(species, withers, marks, each);
      assertArchetypeRefused(result);
      assert.equal(result.value, null);
    }
  });

  test("keeps the usable marks before an over-hurried reversal", (): void => {
    const result = planEquineCuttingArchetype(species, withers, [
      { time: 0, x: 0, z: 2 },
      { time: 1, x: 1, z: 2 },
      { time: 1.4, x: 0, z: 2 },
      { time: 1.8, x: 1, z: 2 },
    ], cut);
    assertArchetypeRefused(result, {
      axis: "cutting reversal",
      location: { filmTime: 1.4 },
    });
    assert.deepEqual(result.value, [
      { time: 0.5, x: 0, z: 3 },
      { time: 1.5, x: 1, z: 3 },
      { time: 1.9, x: 0, z: 3 },
    ]);
  });
});
