import { AutoMovieEngineEntity, AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieEntity,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { createFlower } from "./createFlower";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The model's own placement: the entity's root at the world origin. */
const ROOT: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};

test("draws the oxeye daisy's band middles with its stem on one hinge", (): void => {
  const plant = requireArchetypeFixture(createFlower({}));
  // NC State: height 1-3 ft, bloom 1-2 in, leaf 3-6 in.
  // Stutz et al.: (10.3 g / 10 + 12.92 g / 4) / 2 is 2.13 g per shoot.
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(plant.dimensions).map(([k, v]) => [k, Math.round(v * 1e6) / 1e6]),
    ),
    { height: 0.6096, bloom: 0.0381, leaf: 0.1143, mass: 0.00213 },
  );
  assert.deepEqual(
    plant.affordances.filter(({ kind }) => kind === "hinge").map(({ id }) => id),
    ["stem"],
  );
});

test("is an entity whose stem bends a quarter turn either way toward the wind", (): void => {
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(requireArchetypeFixture(createFlower({})));
  const prepared = AutoMovieEngineEntity.prepare(entity);
  for (const id of ["stem"] as const) {
    const link: IAutoMovieArticulatedRig.IBone<string> = entity.rig.bones.find(
      ({ bone }) => bone === id,
    )!;
    assert.deepEqual(
      [link.parent, link.joint.type, link.joint.type === "revolute" ? link.joint.limit : null],
      ["root", "revolute", { type: "range", min: -90, max: 90 }],
    );
    // The hinge's +X runs up the stem; a positive travel leans it toward +Z.
    const rest = prepared.pose({ root: ROOT, links: {}, travels: {} }).links[id]!;
    const bent = prepared.pose({ root: ROOT, links: {}, travels: { [id]: 30 } }).links[id]!;
    const up = (rotation: IAutoMovieQuaternion): IAutoMovieVector3 =>
      AutoMovieEngineQuaternion.rotateVector(rotation, { x: 1, y: 0, z: 0 });
    assert.ok(up(rest.rotation).y > 0.7, `${id} stands up`);
    assert.ok(up(bent.rotation).z > up(rest.rotation).z + 0.3, `${id} leans toward +Z`);
    assert.deepEqual(bent.position, rest.position);
  }
});
