import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { createOxArchetype } from "./createOxArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createOxArchetype", (): void => {
  test("lays symmetric horns and ears and exposes head, horns and hind roping targets", (): void => {
    const ox = requireArchetypeFixture(createOxArchetype({ mass: 450 }));
    const ids: Set<string> = new Set(ox.parts.map((part): string => part.id));
    for (const expected of ["leftHorn", "rightHorn", "leftEar", "rightEar"])
      assert.ok(ids.has(expected), expected);

    const head = ox.affordance("head");
    const horns = ox.affordance("horns");
    const hind = ox.affordance("hind");
    assert.equal(head.kind, "surface");
    assert.equal(horns.kind, "surface");
    assert.equal(hind.kind, "surface");
    // Horns target sits above the poll; hind target sits behind the head and lower than it.
    assert.ok(horns.frame.translation.y > head.frame.translation.y);
    assert.ok(hind.frame.translation.z < head.frame.translation.z);
    assert.ok(hind.frame.translation.y < head.frame.translation.y);
    assert.ok(AutoMovieEngineVector3.distance(horns.frame.translation, hind.frame.translation) > 0.5);
  });

  test("reports independent yoke and pack fields together with an invalid lead and mass", (): void => {
    const hook = { radius: 0.01, opening: 0.06, depth: 0.05 };
    const result = createOxArchetype({
      mass: 0,
      lead: { width: 0.03, thickness: 0, leadLength: 0.7, leadRadius: 0.005 },
      equipment: {
        yoke: { width: 0, radius: 0.03, neckAt: 0.1, clearance: 0.01, hook },
        pack: { length: 0, width: 0.1, thickness: 0, railRadius: 0.015, clearance: 0.01, hook },
      },
    });
    assert.equal(result.success, false);
    const paths = new Set(result.errors.map((error) => error.path));
    for (const path of [
      "$input.mass",
      "$input.lead.thickness",
      "$input.equipment.yoke.width",
      "$input.equipment.pack.length",
      "$input.equipment.pack.thickness",
    ])
      assert.ok(paths.has(path), path);
  });
});
