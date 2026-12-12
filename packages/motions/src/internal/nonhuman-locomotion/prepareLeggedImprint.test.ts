import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeEquineGait,
  AutoMovieArchetypeHorse,
  AutoMovieArchetypeQuadrupedEntity,
} from "@automovie/archetypes";
import {
  AutoMovieEngineEntity,
  AutoMovieEngineMotionTrajectoryPlanner,
  type AutoMovieEngineGroundImprint,
} from "@automovie/engine";
import type { IAutoMovieMotionGround, IAutoMovieVector3 } from "@automovie/interface";

import { prepareLeggedImprint } from "./prepareLeggedImprint";
import { move } from "./legged-motion/move";
import { requireArchetypeFixture } from "../test/requireArchetypeFixture";

const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));
const entity = AutoMovieArchetypeQuadrupedEntity.of(horse);
const reader = AutoMovieEngineEntity.prepare(entity);
const ground: IAutoMovieMotionGround = { height: (): number => 0 };
const trajectory = AutoMovieEngineMotionTrajectoryPlanner.plan({
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "straight", length: 3 }],
  cruise: 1.5,
  startSpeed: 1.5,
  endSpeed: 1.5,
});
assert.ok(trajectory.success);
const result = move({
  table: AutoMovieArchetypeEquineGait.TABLE,
  body: { withers: horse.dimensions.withersHeight!, hip: 0.98, mass: 500 },
  entity,
  ground,
  trajectory: trajectory.value,
});
assert.ok(result.success);
/** The movement admitted above. */
type Moved = Extract<typeof result, { success: true }>;
const moved: Moved = result;
const { plan, footfalls } = moved;
/** The stances that touch down and lift off inside the movement. */
const interior: number[] = footfalls.stances.flatMap(({ start, end }, index: number) =>
  plan.start < start && end < plan.end ? [index] : [],
);
const SPACING: number = 1 / 32;
const MATERIAL: AutoMovieEngineGroundImprint.IMaterial = {
  spacing: SPACING,
  compliance: 1 / 1_024_000,
  depth: 0.01,
  compression: 1,
  repose: 45,
};

/** A 4 by 6 cell rectangle around the stance's displayed sole at touchdown. */
function patch(index: number, shift: number = 0): readonly IAutoMovieVector3[] {
  const stance = footfalls.stances[index]!;
  const sole: IAutoMovieVector3 =
    reader.pose(plan.pose(stance.start)).effectors[stance.effector]!.position;
  const x: number = Math.round(sole.x / SPACING) * SPACING + shift;
  const z: number = Math.round(sole.z / SPACING) * SPACING;
  return [
    { x: x - 2 * SPACING, y: 0, z: z - 3 * SPACING },
    { x: x + 2 * SPACING, y: 0, z: z - 3 * SPACING },
    { x: x + 2 * SPACING, y: 0, z: z + 3 * SPACING },
    { x: x - 2 * SPACING, y: 0, z: z + 3 * SPACING },
  ];
}

/** The movement with its entity reads and pose reads counted. */
function counted(): { movement: Moved; counts: { entity: number; poses: number[] } } {
  const counts = { entity: 0, poses: [] as number[] };
  return {
    counts,
    movement: {
      ...moved,
      plan: {
        ...plan,
        get entity() {
          ++counts.entity;
          return plan.entity;
        },
        pose: (t: number) => {
          counts.poses.push(t);
          return plan.pose(t);
        },
      },
    },
  };
}

describe("prepareLeggedImprint", () => {
  test("presses a loaded patch at its stance's touchdown with the pressure's depth", () => {
    const stance: number = interior[0]!;
    const result = prepareLeggedImprint({
      movement: moved,
      ground,
      material: MATERIAL,
      contacts: [{ stance, load: 120, outline: patch(stance) }],
    });
    assert.ok(result.success);
    // 120 N over 0.125 m by 0.1875 m is 5120 Pa, so 5 mm at 1/1,024,000 m/Pa.
    const print = result.value.prints[0]!;
    assert.equal(result.value.prints.length, 1);
    assert.equal(print.time, footfalls.stances[stance]!.start);
    assert.ok(Math.abs(print.depth - 0.005) <= 1e-12);
    assert.ok(Math.abs(result.value.sunk(0)(footfalls.stances[stance]!.end)) <= 1e-12);
  });

  test("prepares the entity once and poses each loaded touchdown once", () => {
    const stances: number[] = interior.slice(0, 3);
    const { movement, counts } = counted();
    const result = prepareLeggedImprint({
      movement,
      ground,
      material: MATERIAL,
      contacts: stances.map((stance: number) => ({ stance, load: 120, outline: patch(stance) })),
    });
    assert.ok(result.success);
    assert.equal(counts.entity, 1);
    assert.deepEqual(
      counts.poses,
      [...new Set(stances.map((stance: number) => footfalls.stances[stance]!.start))],
    );
  });

  test("reads no pose on rigid ground or for unloaded patches", () => {
    const stance: number = interior[0]!;
    for (const [material, load] of [
      [{ ...MATERIAL, compliance: 0 }, 120],
      [{ ...MATERIAL, depth: 0 }, 120],
      [MATERIAL, 0],
    ] as const) {
      const { movement, counts } = counted();
      const result = prepareLeggedImprint({
        movement,
        ground,
        material,
        contacts: [{ stance, load, outline: patch(stance, 1) }],
      });
      assert.ok(result.success);
      assert.deepEqual(counts, { entity: 0, poses: [] });
      assert.equal(result.value.prints.length, 0);
    }
  });

  test("refuses unknown or repeated stances, a moved ground and a detached patch", () => {
    const [first, second] = interior as [number, number];
    const cases = [
      [[first, first], ground, 0, "contacts[1].stance"],
      [[second, first], ground, 0, "contacts[1].stance"],
      [[footfalls.stances.length], ground, 0, "contacts[0].stance"],
      [[first], { height: (): number => 0.1 }, 0, "contacts[0].ground"],
      [[first], ground, 1, "contacts[0].outline"],
    ] as const;
    for (const [stances, floor, shift, axis] of cases) {
      const result = prepareLeggedImprint({
        movement: moved,
        ground: floor,
        material: MATERIAL,
        contacts: stances.map((stance: number) => ({
          stance,
          load: 120,
          outline: stance < footfalls.stances.length ? patch(stance, shift) : patch(first),
        })),
      });
      assert.ok(!result.success);
      assert.deepEqual(result.errors.map((error) => [error.domain, error.path]), [
        ["constraint", `$input.${axis}`],
      ]);
    }
  });
});
