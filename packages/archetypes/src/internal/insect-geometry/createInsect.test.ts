import { AutoMovieEngineEntity, AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieEntity,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { createInsect } from "./createInsect";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The model's own placement: the entity's root at the world origin. */
const ROOT: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};

/** The wings, each mirrored. */
const SIDES = ["left", "right"] as const;

test("draws the worker honey bee's band middles and roots each wing pair on the thorax", (): void => {
  const insect = requireArchetypeFixture(createInsect({}));
  // Animal Diversity Web: workers 10 to 15 mm. The stock mass band is 80 to 120 mg.
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(insect.dimensions).map(([k, v]) => [k, Math.round(v * 1e9) / 1e9]),
    ),
    { length: 0.0125, mass: 0.0001 },
  );
  const left: IAutoMovieVector3 = insect.affordance("leftWing").frame.translation;
  const right: IAutoMovieVector3 = insect.affordance("rightWing").frame.translation;
  assert.deepEqual([left.x, left.y, left.z], [-right.x, right.y, right.z]);
  assert.ok(left.x > 0 && left.y > 0);
});

test("is an entity whose wings stroke 45 degrees ahead and fold 90 back on the root", (): void => {
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(requireArchetypeFixture(createInsect({})));
  for (const side of SIDES) {
    const wing: IAutoMovieArticulatedRig.IBone<string> = entity.rig.bones.find(
      ({ bone }) => bone === `${side}Wing`,
    )!;
    assert.deepEqual(
      [wing.parent, wing.joint.type, wing.joint.type === "revolute" ? wing.joint.limit : null],
      ["root", "revolute", { type: "range", min: -45, max: 90 }],
    );
  }
});

test("folds both wings back over the abdomen on a positive travel", (): void => {
  const prepared = AutoMovieEngineEntity.prepare(
    AutoMovieEngineEntity.fromModel(requireArchetypeFixture(createInsect({}))),
  );
  const folded = prepared.pose({
    root: ROOT,
    links: {},
    travels: { leftWing: 90, rightWing: 90 },
  }).links;
  for (const side of SIDES) {
    // The hinge frame's +X runs out along the wing; folded, it points back.
    const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      folded[`${side}Wing`]!.rotation,
      { x: 1, y: 0, z: 0 },
    );
    assert.ok(along.z < -1 + 1e-9, `${side} wing folds back: ${along.z}`);
  }
});
