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

import { createShrub } from "./createShrub";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The model's own placement: the entity's root at the world origin. */
const ROOT: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};

test("draws the common boxwood's band middles with three stem hinges", (): void => {
  const plant = requireArchetypeFixture(createShrub({}));
  // NC State: height 5-20 ft and width 5-15 ft. De Cáceres et al.: 0.06-14.74 kg dry biomass.
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(plant.dimensions).map(([k, v]) => [k, Math.round(v * 1e6) / 1e6]),
    ),
    { height: 3.81, width: 3.048, mass: 7.4 },
  );
  assert.deepEqual(
    plant.affordances.filter(({ kind }) => kind === "hinge").map(({ id }) => id),
    ["stem0", "stem1", "stem2"],
  );
});

test("is an entity whose main stems bend a quarter turn either way, siblings on the root", (): void => {
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(requireArchetypeFixture(createShrub({})));
  const prepared = AutoMovieEngineEntity.prepare(entity);
  for (const id of ["stem0", "stem1", "stem2"] as const) {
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
