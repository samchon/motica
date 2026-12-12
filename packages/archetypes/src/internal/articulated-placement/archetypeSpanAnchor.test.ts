import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import { archetypeSpanAnchor } from "./archetypeSpanAnchor";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { requireArchetypeFinding } from "../test/archetypes/requireArchetypeFinding";

/** A quarter turn about +Y carries local +X to world -Z and local +Z to world +X. */
const QUARTER: IAutoMovieTransform = {
  translation: { x: 1, y: 2, z: 3 },
  rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
  scale: { x: 1, y: 1, z: 1 },
};

function part(id: string, transform: IAutoMovieTransform | null): IAutoMovieModelPart {
  return {
    id,
    name: null,
    geometry: { type: "primitive", shape: { type: "sphere", radius: 0.1 } },
    material: null,
    attachedBone: null,
    transform,
  };
}

test("expresses a model point in its carrier's frame by inverting the carrier's turn and offset", (): void => {
  // World (1, 2, 2) lies 1 m along world -Z from the carrier, which is its local +X.
  const end: AutoMovieArchetypeSpan.IPartEnd = requireArchetypeFixture(
    archetypeSpanAnchor("rig", [part("post", QUARTER)], "post", { x: 1, y: 2, z: 2 }),
  );
  assert.equal(end.type, "part");
  assert.equal(end.part, "post");
  assert.ok(Math.abs(end.at.x - 1) <= 1e-12 && Math.abs(end.at.y) <= 1e-12 && Math.abs(end.at.z) <= 1e-12);
});

test("reads a carrier without a transform as standing at the model origin", (): void => {
  assert.deepEqual(requireArchetypeFixture(archetypeSpanAnchor("rig", [part("post", null)], "post", { x: 0.5, y: -1, z: 2 })).at, {
    x: 0.5,
    y: -1,
    z: 2,
  });
});

test("refuses a carrier that is not built yet, listing the built parts", (): void => {
  const finding: ReturnType<typeof requireArchetypeFinding> = requireArchetypeFinding(
    archetypeSpanAnchor("rig", [part("post", null), part("beam", null)], "mast", { x: 0, y: 0, z: 0 }),
  );
  assert.deepEqual([finding.domain, finding.archetype, finding.axis, finding.value, finding.feasible], [
    "archetype", "rig", "span.anchor", "mast", { kind: "alternatives", values: ["post", "beam"] },
  ]);
});

test("refuses a scaled carrier and one whose turn is not a unit quaternion", (): void => {
  for (const transform of [
    { ...QUARTER, scale: { x: 1, y: 2, z: 1 } },
    { ...QUARTER, rotation: { x: 0, y: 0, z: 0, w: 1.001 } },
  ]) {
    const finding: ReturnType<typeof requireArchetypeFinding> = requireArchetypeFinding(
      archetypeSpanAnchor("rig", [part("post", transform)], "post", { x: 0, y: 0, z: 0 }),
    );
    assert.deepEqual([finding.domain, finding.axis, finding.value, finding.feasible], ["archetype", "span.anchor", "post", null]);
  }
});
