import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";
import { AutoMovieArchetypeStartingGate } from "../../sport/AutoMovieArchetypeStartingGate";
import { createStartingGateArchetype } from "./createStartingGateArchetype";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypePassage } from "../../core/AutoMovieArchetypePassage";
import { vclose } from "@automovie/config";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

const ROUNDING: number = 1e-12;
const PITCH: number = AutoMovieArchetypeStartingGate.PITCH;

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3, label: string): void {
  assert.ok(Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= ROUNDING, `${label}: ${JSON.stringify(actual)}`);
}

test("divides a row of stalls by one more partition than stalls, centred on the origin", (): void => {
  const gate = requireArchetypeFixture(createStartingGateArchetype({ stalls: 3 }, 8));
  const partitions = gate.parts.filter(({ id }) => /^partition\d+$/.test(id));
  assert.equal(partitions.length, 4);
  partitions.forEach((partition, k): void => {
    assert.ok(partition.transform !== null);
    assert.ok(Math.abs(partition.transform.translation.x - (k - 1.5) * PITCH) <= ROUNDING, partition.id);
  });
  const stalls = gate.affordances.filter(({ id }) => /^stall\d+$/.test(id));
  assert.deepEqual(stalls.map(({ frame }) => Math.round(frame.translation.x / PITCH)), [-1, 0, 1]);
  const mass: number | undefined = gate.dimensions.mass;
  assert.ok(mass !== undefined && Math.abs((gate.body?.mass ?? NaN) - 3 * mass) <= ROUNDING * 3 * mass);
});

test("hangs two front leaves per stall on hinges that open both out toward +Z with the first", (): void => {
  const gate = requireArchetypeFixture(createStartingGateArchetype({ stalls: 2 }, 8));
  const doors = gate.affordances.filter(({ id }) => /^door\d+$/.test(id));
  assert.deepEqual(doors.map(({ id }) => id), ["door0", "door1", "door2", "door3"]);
  for (const door of doors) {
    assert.equal(door.kind, "hinge");
    assert.equal(door.travel, AutoMovieArchetypeStartingGate.SWING);
    assert.deepEqual(door.follows, door.id === "door0" ? undefined : { type: "ratio", id: "door0", ratio: 1 });
    // Turning a point on the leaf, toward the stall's middle (local +X), about the hinge axis (local +Y) by a
    // positive quarter turn carries it out toward +Z.
    const axis = AutoMovieEngineQuaternion.rotateVector(door.frame.rotation, { x: 0, y: 1, z: 0 });
    const reach = AutoMovieEngineQuaternion.rotateVector(door.frame.rotation, { x: 1, y: 0, z: 0 });
    const swung = AutoMovieEngineQuaternion.rotateVector(AutoMovieEngineQuaternion.prepareAxisAngle(axis)(90), reach);
    assert.ok(swung.z > 1 - 1e-9, `${door.id} ${JSON.stringify(swung)}`);
  }
});

test("hinges each rear door at its +X partition so it swings back toward -Z", (): void => {
  const gate = requireArchetypeFixture(createStartingGateArchetype({ stalls: 1 }, 8));
  const rear = gate.affordances.find(({ id }) => id === "rear0");
  const depth: number | undefined = gate.dimensions.depth;
  const partition: number | undefined = gate.dimensions.partition;
  assert.ok(rear !== undefined && depth !== undefined && partition !== undefined);
  assert.ok(Math.abs(rear.frame.translation.x - (PITCH - partition) / 2) <= ROUNDING);
  assert.ok(Math.abs(rear.frame.translation.z + depth) <= ROUNDING);
  const axis = AutoMovieEngineQuaternion.rotateVector(rear.frame.rotation, { x: 0, y: 1, z: 0 });
  const reach = AutoMovieEngineQuaternion.rotateVector(rear.frame.rotation, { x: 1, y: 0, z: 0 });
  near(reach, { x: -1, y: 0, z: 0 }, "reaches toward -X");
  assert.ok(AutoMovieEngineQuaternion.rotateVector(AutoMovieEngineQuaternion.prepareAxisAngle(axis)(90), reach).z < -1 + 1e-9);
});

test("refuses a stall count that is not a whole number from one to the most a gate carries", (): void => {
  for (const stalls of [0, 2.5, AutoMovieArchetypeStartingGate.MOST_STALLS + 1])
    assertArchetypeRefused(createStartingGateArchetype({ stalls }), { archetype: "startingGate", axis: "stalls", value: stalls });
});


describe("createStartingGateArchetype doors", (): void => {
  /** A part's placed middle, metres in the gate's frame. */
  function centre(gate: Extract<ReturnType<typeof createStartingGateArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"], id: string): IAutoMovieVector3 {
    const part: IAutoMovieModelPart | undefined = gate.parts.find((candidate) => candidate.id === id);
    assert.ok(part?.transform, id);
    return part.transform.translation;
  }

  test("lays the default 14 stalls one Derby pitch apart behind the gate's front, about its middle", (): void => {
    const gate = requireArchetypeFixture(createStartingGateArchetype({}, 1012));
    const stalls = gate.affordances.filter(({ id }) => /^stall\d+$/.test(id));
    assert.equal(stalls.length, 14);
    stalls.forEach(({ frame: { translation } }, k): void => {
      assert.ok(Math.abs(translation.x - (k + 0.5 - 7) * PITCH) <= ROUNDING, `stall${k} x`);
      assert.equal(translation.y, 0);
      assert.ok(translation.z < 0, `stall${k} behind the front`);
    });
    for (const count of [1, 20]) assert.equal(requireArchetypeFixture(createStartingGateArchetype({ stalls: count })).affordances.filter(({ id }) => /^stall\d+$/.test(id)).length, count);
  });

  test("swings every front leaf out along its partition on one travel of door0, the rear doors shut", (): void => {
    const gate = requireArchetypeFixture(createStartingGateArchetype({}, 1012));
    const clear: number = gate.affordance("stall0").width!;
    const open = requireArchetypeFixture(gate.articulate({ door0: AutoMovieArchetypeStartingGate.SWING }));
    for (const index of [0, 1, 27]) {
      const closed: IAutoMovieVector3 = centre(gate, `leaf${index}`);
      const middle: number = (Math.floor(index / 2) + 0.5 - 7) * PITCH;
      assert.ok(Math.abs(closed.z) <= ROUNDING, `leaf${index} shut on the front`);
      assert.ok(vclose(centre(open, `leaf${index}`), { x: middle + ((index % 2 === 0 ? -1 : 1) * clear) / 2, y: closed.y, z: clear / 4 }, 1e-9), `leaf${index} open`);
    }
    near(centre(open, "rear-leaf5"), centre(gate, "rear-leaf5"), "rear door shut");
  });

  test("swings one rear door back to load its stall while the front stays shut", (): void => {
    const gate = requireArchetypeFixture(createStartingGateArchetype({}, 1012));
    const clear: number = gate.affordance("stall0").width!;
    const loading = requireArchetypeFixture(gate.articulate({ rear5: AutoMovieArchetypeStartingGate.SWING }));
    assert.ok(centre(loading, "rear-leaf5").z < centre(gate, "rear-leaf5").z - clear / 4);
    near(centre(loading, "leaf0"), centre(gate, "leaf0"), "front leaf shut");
  });

  test("fits a tall saddle horse's rest footprint, stirrups included, inside a stall's clear width", (): void => {
    const clear: number = requireArchetypeFixture(createStartingGateArchetype({}, 1012)).affordance("stall0").width!;
    const xs: number[] = readArchetypeOperation(AutoMovieArchetypePassage.footprint(requireArchetypeFixture(AutoMovieArchetypeHorse.create({ withersHeight: 1.8 })))).outline.map(({ x }) => x);
    assert.ok(Math.max(...xs) - Math.min(...xs) < clear);
  });

  test("rebuilds the same gate from a seed and varies it with another", (): void => {
    const gate: string = JSON.stringify(requireArchetypeFixture(createStartingGateArchetype({}, 1012)));
    assert.equal(JSON.stringify(requireArchetypeFixture(createStartingGateArchetype({}, 1012))), gate);
    assert.notEqual(JSON.stringify(requireArchetypeFixture(createStartingGateArchetype({}, 1013))), gate);
  });
});
