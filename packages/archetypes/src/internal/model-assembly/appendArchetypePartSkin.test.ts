import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineModelValidation } from "@automovie/engine";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { skinnedArchetypePart } from "./skinnedArchetypePart";

function builder(): AutoMovieArchetypeBuilder<never, never> {
  return new AutoMovieArchetypeBuilder<never, never>({
    name: "bar pair",
    draw: new AutoMovieArchetypeDrawSession<never>("bar pair", {}, undefined, {}),
    material: "wood",
  });
}

// A closed tetrahedron, wound outward, its two lower corners on one bar and its two upper on the other.
const MESH = {
  positions: [0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0],
  normals: null,
  uvs: null,
  indices: [0, 1, 2, 0, 3, 1, 0, 2, 3, 1, 3, 2],
  skin: null,
};
const INFLUENCES = {
  joints: ["lower", "upper"],
  boneIndices: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  weights: [1, 0, 0, 0, 1, 0, 0, 0, 0.5, 0.5, 0, 0, 1, 0, 0, 0],
};

describe("appendArchetypePartSkin", (): void => {
  test("binds each joint at the placement its part was laid at and lays the skin at the origin, massless", (): void => {
    const model = builder()
      .rod("lower", 0.05, { x: 0, y: 0, z: 0 }, { x: 0, y: 0.5, z: 0 })
      .rod("upper", 0.05, { x: 0, y: 0.5, z: 0 }, { x: 0.3, y: 0.9, z: 0 })
      .partSkin("skin", MESH, INFLUENCES, { color: "#8b5a2b" })
      .build(2);
    const skin = model.parts.find((part): boolean => part.id === "skin");
    assert.ok(skin !== undefined && skin.geometry.type === "mesh" && skin.geometry.mesh.partSkin !== undefined);
    assert.ok(skinnedArchetypePart(skin));
    assert.deepEqual(skin.transform?.translation, { x: 0, y: 0, z: 0 });
    assert.deepEqual(skin.transform?.rotation, { x: 0, y: 0, z: 0, w: 1 });
    assert.deepEqual(
      skin.geometry.mesh.partSkin.binds,
      ["lower", "upper"].map((id: string) => model.parts.find((part): boolean => part.id === id)?.transform),
    );
    assert.equal(model.masses["skin"] ?? 0, 0);
    assert.ok(Math.abs((model.masses["lower"] ?? 0) + (model.masses["upper"] ?? 0) - 2) < 1e-9);
    assert.equal(model.shapes().some((shape): boolean => shape.id === "skin"), false);
    const validation = AutoMovieEngineModelValidation.validateModel({ model });
    assert.ok(validation.success, validation.success ? "" : JSON.stringify(validation.errors.slice(0, 3)));
  });

  test("refuses a joint no part was laid at before the skin", (): void => {
    assert.throws(
      (): unknown =>
        builder()
          .rod("lower", 0.05, { x: 0, y: 0, z: 0 }, { x: 0, y: 0.5, z: 0 })
          .partSkin("skin", MESH, INFLUENCES),
      (error: unknown): boolean =>
        error instanceof Error && error.message.includes(`binds "upper", which is no part laid`),
    );
  });
});
