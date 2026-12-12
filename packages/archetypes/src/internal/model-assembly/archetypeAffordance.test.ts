import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieTransform } from "@automovie/interface";

import { archetypeAffordance } from "./archetypeAffordance";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { requireArchetypeFinding } from "../test/archetypes/requireArchetypeFinding";

const AT: IAutoMovieTransform = { translation: { x: 0, y: 0.4, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
const SEAT: IAutoMovieAffordance = { id: "seat", kind: "surface", extent: null, frame: AT };
const BACK: IAutoMovieAffordance = { id: "back", kind: "surface", extent: null, frame: AT };

test("finds a declared affordance by id", (): void => {
  assert.equal(requireArchetypeFixture(archetypeAffordance({ id: "chair-1", name: "chair", affordances: [SEAT, BACK] }, "back", "chair")), BACK);
});

test("refuses an undeclared id, listing the declared ones and naming the model", (): void => {
  const finding: ReturnType<typeof requireArchetypeFinding> = requireArchetypeFinding(
    archetypeAffordance({ id: "chair-1", name: "chair", affordances: [SEAT, BACK] }, "arm", "chair"),
  );
  assert.deepEqual([finding.domain, finding.kind, finding.archetype, finding.axis, finding.value, finding.feasible, finding.reason], [
    "archetype", "affordance", "chair", "affordance", "arm", { kind: "alternatives", values: ["seat", "back"] },
    'chair has no affordance "arm"',
  ]);
  const unnamed: ReturnType<typeof requireArchetypeFinding> = requireArchetypeFinding(
    archetypeAffordance({ id: "chair-1", name: null, affordances: [] }, "arm", "chair"),
  );
  assert.deepEqual([unnamed.feasible, unnamed.reason], [
    { kind: "alternatives", values: [] }, 'chair-1 has no affordance "arm"',
  ]);
});
