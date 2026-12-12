import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordanceCoupling, IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeElevator } from "../../architecture/AutoMovieArchetypeElevator";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeAssembly } from "../../core/AutoMovieArchetypeAssembly";
import { admitAssemblyCoupling } from "./admitAssemblyCoupling";
import { prepareAssemblyRest } from "./prepareAssemblyRest";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { requireArchetypeFinding } from "../test/archetypes/requireArchetypeFinding";

const PLACED: IAutoMovieTransform = { translation: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
const MEMBERS = { car: { archetype: requireArchetypeFixture(AutoMovieArchetypeElevator.create(undefined, 7)), placement: PLACED } };
const REST: AutoMovieArchetype.IProps<AutoMovieArchetypeAssembly.Ids<typeof MEMBERS>, never> =
  requireArchetypeFixture(prepareAssemblyRest("assembly", "lift", "lift", MEMBERS))[0];

test("couples an articulation to another, leaving every other affordance as it was", (): void => {
  const follows: IAutoMovieAffordanceCoupling & { id: AutoMovieArchetypeAssembly.Ids<typeof MEMBERS> } = {
    type: "ratio",
    id: "car/leftDoor",
    ratio: -1,
  };
  const coupled: typeof REST = requireArchetypeFixture(admitAssemblyCoupling<typeof MEMBERS>("assembly", REST, "car/rightDoor", follows));
  assert.deepEqual(coupled.affordances.find(({ id }) => id === "car/rightDoor")?.follows, follows);
  assert.equal(coupled.affordances.length, REST.affordances.length);
  for (const [k, affordance] of coupled.affordances.entries()) if (affordance.id !== "car/rightDoor") assert.equal(affordance, REST.affordances[k]);
  assert.equal(REST.affordances.find(({ id }) => id === "car/rightDoor")?.follows, undefined);
});

test("refuses a follower that is no articulation, listing the assembly's articulations", (): void => {
  const assembly: AutoMovieArchetypeAssembly<typeof MEMBERS> = requireArchetypeFixture(
    AutoMovieArchetypeAssembly.of("lift", "lift", MEMBERS),
  );
  const refused: ReturnType<typeof assembly.couple> = assembly.couple(
    "car/floor", { type: "ratio", id: "car/leftDoor", ratio: 1 },
  );
  const error: ReturnType<typeof requireArchetypeFinding> = requireArchetypeFinding(refused);
  assert.equal(refused.value, assembly);
  assert.ok(error.feasible?.kind === "alternatives");
  assert.equal(error.axis, "articulation");
  assert.equal(error.value, "car/floor");
  const values: readonly string[] = error.feasible.values;
  assert.ok(values.includes("car/leftDoor") && values.includes("car/rightDoor"), values.join());
  assert.ok(!values.includes("car/floor"));
});

test("refuses a second coupling of the same follower, naming the leader it has", (): void => {
  const once: typeof REST = requireArchetypeFixture(
    admitAssemblyCoupling<typeof MEMBERS>("assembly", REST, "car/rightDoor", { type: "ratio", id: "car/leftDoor", ratio: -1 }),
  );
  const error: ReturnType<typeof requireArchetypeFinding> = requireArchetypeFinding(
    admitAssemblyCoupling<typeof MEMBERS>("assembly", once, "car/rightDoor", { type: "ratio", id: "car/leftDoor", ratio: 1 }),
  );
  assert.deepEqual([error.domain, error.axis, error.feasible, error.reason], [
    "archetype", "car/rightDoor", { kind: "alternatives", values: ["car/leftDoor"] },
    '"car/rightDoor" already follows "car/leftDoor"',
  ]);
});
