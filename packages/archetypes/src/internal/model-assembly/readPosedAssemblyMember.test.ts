import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeElevator } from "../../architecture/AutoMovieArchetypeElevator";
import type { AutoMovieArchetypeAssembly } from "../../core/AutoMovieArchetypeAssembly";
import { readPosedAssemblyMember } from "./readPosedAssemblyMember";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const CAR = requireArchetypeFixture(AutoMovieArchetypeElevator.create(undefined, 7));
const PLACED: IAutoMovieTransform = { translation: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
const MEMBERS: Readonly<Record<string, AutoMovieArchetypeAssembly.IMember>> = { car: { archetype: CAR, placement: PLACED } };

test("poses a member by the travel the assembly reads under its prefixed ids", (): void => {
  const read: string[] = [];
  const posed = requireArchetypeFixture(readPosedAssemblyMember("lift", MEMBERS, "car", (id) => {
    read.push(id);
    return { success: true, value: id === "car/leftDoor" ? 0.2 : 0 };
  }));
  assert.ok(read.includes("car/leftDoor") && read.includes("car/rightDoor"), read.join());
  assert.ok(read.every((id) => id.startsWith("car/")));
  assert.deepEqual(posed.affordance("leftDoor").frame, requireArchetypeFixture(CAR.articulate({ leftDoor: 0.2 })).affordance("leftDoor").frame);
  assert.deepEqual(posed.affordance("rightDoor").frame, CAR.affordance("rightDoor").frame);
});

test("refuses a member the assembly does not have, listing its members", (): void => {
  assertArchetypeRefused(readPosedAssemblyMember("lift", MEMBERS, "van", () => ({ success: true, value: 0 })), {
    domain: "archetype",
    archetype: "lift",
    axis: "member",
    value: "van",
    feasible: { kind: "alternatives", values: ["car"] },
  });
});
