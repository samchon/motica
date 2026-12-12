import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { admitQuadrupedLocomotionArchetype } from "./admitQuadrupedLocomotionArchetype";

const WALK: AutoMovieArchetypeQuadrupedGait.IGait = {
  rows: [{ speed: 1, stride: 1, deviation: 0, stance: 0.6 }],
  phases: { leftFore: 0, rightFore: 0.5, leftHind: 0.75, rightHind: 0.25 },
  bob: 0,
  nod: { range: 0, timing: "support" },
  fold: { fore: 0, hind: 0 },
  lift: { fore: 0, hind: 0 },
};

const TROT: AutoMovieArchetypeQuadrupedGait.IGait = {
  ...WALK,
  rows: [{ speed: 2, stride: 0.8, deviation: 0, stance: 0.3 }],
  phases: { leftFore: 0, rightFore: 0.5, leftHind: 0.5, rightHind: 0 },
  change: { type: "speed", speed: 1.5 },
};

const BACK: AutoMovieArchetypeQuadrupedGait.IGait = {
  ...WALK,
  phases: { leftFore: 0, rightFore: 0.5, leftHind: 0.5, rightHind: 0 },
};

const TABLE: AutoMovieArchetypeQuadrupedGait.ITable = {
  limbs: AutoMovieArchetypeQuadrupedGait.LIMBS,
  order: ["walk", "trot"],
  explicit: ["reinBack"],
  backward: "reinBack",
  gaits: { walk: WALK, trot: TROT, reinBack: BACK },
  reference: 1,
  hysteresis: 0.1,
  follow: { fore: 0.5, hind: 0.25 },
};

describe("admitQuadrupedLocomotionArchetype", (): void => {
  test("copies an admissible table without sharing the caller's rows or phases", (): void => {
    const admitted: AutoMovieArchetypeQuadrupedGait.ITable =
      requireArchetypeFixture(admitQuadrupedLocomotionArchetype(TABLE));
    assert.deepEqual(admitted, TABLE);
    assert.notEqual(admitted.gaits.walk?.rows, WALK.rows);
    assert.notEqual(admitted.gaits.trot?.phases, TROT.phases);
  });

  test("refuses each malformed table on the axis of its fault", (): void => {
    for (const [label, table, axis] of [
      ["no ordered gait", { ...TABLE, order: [], gaits: { reinBack: BACK } }, "table.order"],
      ["a zero reference", { ...TABLE, reference: 0 }, "table.reference"],
      ["a negative hysteresis", { ...TABLE, hysteresis: -0.1 }, "table.hysteresis"],
      ["a follow above one", { ...TABLE, follow: { fore: 1.5, hind: 0 } }, "table.follow.fore"],
      ["limbs out of order", { ...TABLE, limbs: [...TABLE.limbs].reverse() }, "table.limbs"],
      ["a gait in both lists", { ...TABLE, explicit: ["walk", "reinBack"] }, "table.explicit"],
      ["an ordered gait without a table", { ...TABLE, gaits: { walk: WALK, reinBack: BACK } }, "table.gaits.trot"],
      ["a stride not starting at the left fore", { ...TABLE, gaits: { ...TABLE.gaits, walk: { ...WALK, phases: { ...WALK.phases, leftFore: 0.25 } } } }, "table.gaits.walk.phases.leftFore"],
      ["a phase of one", { ...TABLE, gaits: { ...TABLE.gaits, walk: { ...WALK, phases: { ...WALK.phases, rightHind: 1 } } } }, "table.gaits.walk.phases.rightHind"],
      ["an explicit gait with a change rule", { ...TABLE, gaits: { ...TABLE.gaits, reinBack: TROT } }, "table.gaits.reinBack.change"],
      ["a gait listed nowhere", { ...TABLE, gaits: { ...TABLE.gaits, gallop: TROT } }, "table.gaits"],
      ["an ordered backward gait", { ...TABLE, backward: "walk" }, "table.backward"],
    ] as const)
      assertArchetypeRefused(admitQuadrupedLocomotionArchetype(table), { axis }, label);
  });
});

describe("admitQuadrupedLocomotionArchetype rows", (): void => {
  // Two walk rows at 2 and 4 m/s; the second separates its hind stance.
  const walk: AutoMovieArchetypeQuadrupedGait.IGait = {
    ...WALK,
    rows: [
      { speed: 2, stride: 1, deviation: 0.25, stance: 0.5 },
      { speed: 4, stride: 2, deviation: 0.5, stance: 0.75, hindStance: 1.25 },
    ],
  };
  const table: AutoMovieArchetypeQuadrupedGait.ITable = { limbs: TABLE.limbs, order: ["walk"], gaits: { walk }, reference: 1, hysteresis: 0, follow: { fore: 0, hind: 0.25 } };
  const withRow = (changes: Partial<AutoMovieArchetypeQuadrupedGait.IGait["rows"][number]>): AutoMovieArchetypeQuadrupedGait.ITable => ({
    ...table,
    gaits: { walk: { ...walk, rows: [{ ...walk.rows[0]!, ...changes }, walk.rows[1]!] } },
  });
  test("refuses a row's stride, spread, stance, speed and pair stance on the field that owns it", (): void => {
    for (const [axis, refused] of [
      ["table.gaits.walk.rows[0].stride", withRow({ stride: 0 })],
      ["table.gaits.walk.rows[0].deviation", withRow({ deviation: -0.1 })],
      ["table.gaits.walk.rows[0]", withRow({ stance: 1 })],
      ["table.gaits.walk.rows[0].speed", withRow({ speed: 0 })],
      ["table.gaits.walk.rows[0].stances.fore", withRow({ stances: { fore: 0 } })],
      ["table.gaits.walk.rows[0].stances.hind", withRow({ stances: { hind: 1 } })],
      ["table.gaits.walk.rows[0].stances.fore", withRow({ stances: { fore: Number.NaN } })],
    ] as const)
      assertArchetypeRefused(admitQuadrupedLocomotionArchetype(refused), { axis }, axis);
  });

  test("admits the least positive speed and a negative mass exponent", (): void => {
    const minimum: AutoMovieArchetypeQuadrupedGait.ITable = requireArchetypeFixture(admitQuadrupedLocomotionArchetype(withRow({ speed: Number.MIN_VALUE })));
    assert.equal(minimum.gaits.walk!.rows[0]!.speed, Number.MIN_VALUE);
    const change = { type: "mass", speed: 5, mass: 20, exponent: -0.25 } as const;
    const trot: AutoMovieArchetypeQuadrupedGait.IGait = { ...walk, rows: [{ speed: 5, stride: 1, deviation: 0.1, stance: 0.5 }], change };
    const admitted: AutoMovieArchetypeQuadrupedGait.ITable = requireArchetypeFixture(admitQuadrupedLocomotionArchetype({ ...table, order: ["walk", "trot"], gaits: { walk, trot } }));
    assert.deepEqual(admitted.gaits.trot!.change, change);
  });

  test("keeps each pair's stance override apart from the caller's map, and the omitted pair's stance", (): void => {
    // At 3 m/s the 1.5 s stride holds the fore (0.25 + 0.75) / 2 = 0.5 s and the hind (0.5 + 1.5) / 2 = 1 s.
    const low = { fore: 0.25 };
    const admitted: AutoMovieArchetypeQuadrupedGait.ITable = requireArchetypeFixture(admitQuadrupedLocomotionArchetype({
      ...table,
      gaits: { walk: { ...walk, rows: [{ ...walk.rows[0]!, stances: low }, { ...walk.rows[1]!, stances: { hind: 1.5 } }] } },
    }));
    low.fore = 0.125;
    const timing: AutoMovieArchetypeQuadrupedGait.ITiming = requireArchetypeFixture(
      AutoMovieArchetypeQuadrupedGait.timing({ archetype: "inspection", table: admitted }, "walk", 3),
    );
    assert.ok(Math.abs(timing.duty - 1 / 3) <= 1e-12 && Math.abs(timing.hindDuty! - 2 / 3) <= 1e-12, JSON.stringify(timing));
  });
});
