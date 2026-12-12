import { AutoMovieEngineEntity, AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieEntity,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { createHelicopter } from "./createHelicopter";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The model's own placement: the entity's root at the world origin. */
const ROOT: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};

test("takes the R44 II's certified dimensions and spans each rotor's disc to its diameter", (): void => {
  const helicopter = requireArchetypeFixture(createHelicopter({}));
  // EASA TCDS EASA.IM.R.121 section 2; Robinson's 683 kg empty weight.
  assert.deepEqual(helicopter.dimensions, {
    length: 11.66,
    width: 1.28,
    height: 3.28,
    rotor: 10.06,
    tailRotor: 1.47,
    mass: (683 + 1134) / 2,
  });
  const main: IAutoMovieVector3 = helicopter.affordance("mainRotor").frame.translation;
  const tail: IAutoMovieVector3 = helicopter.affordance("tailRotor").frame.translation;
  assert.deepEqual([main.x, main.z], [0, 0]);
  assert.ok(main.y < 3.28);
  // Main tip ahead of the mast to the tail rotor's tip behind its hub.
  assert.ok(Math.abs(10.06 / 2 - (tail.z - 1.47 / 2) - 11.66) <= 1e-12);
  assert.ok(tail.x > 0, "the tail rotor stands on the boom's left");
  // Each blade spans from its hub to its disc's rim.
  for (const [id, radius] of [
    ["left-rotor-blade", 10.06 / 2],
    ["upper-tail-blade", 1.47 / 2],
  ] as const) {
    const geometry = helicopter.parts.find((part) => part.id === id)!.geometry;
    assert.ok(geometry.type === "primitive" && geometry.shape.type === "box");
    if (geometry.type === "primitive" && geometry.shape.type === "box")
      assert.equal(Math.max(geometry.shape.width, geometry.shape.height), radius);
  }
});

test("is an entity whose rotors turn continuously, the main one about the body's +Y", (): void => {
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(requireArchetypeFixture(createHelicopter({})));
  for (const id of ["mainRotor", "tailRotor"]) {
    const link: IAutoMovieArticulatedRig.IBone<string> = entity.rig.bones.find(
      ({ bone }) => bone === id,
    )!;
    assert.deepEqual([link.parent, link.joint.type], ["root", "continuous"]);
  }
  const prepared = AutoMovieEngineEntity.prepare(entity);
  const rest = prepared.pose({ root: ROOT, links: {}, travels: {} }).links;
  const turned = prepared.pose({
    root: ROOT,
    links: {},
    travels: { mainRotor: 90, tailRotor: 90 },
  }).links;
  // A quarter turn swings the main blades from across the body to along it.
  const across: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    turned.mainRotor!.rotation,
    { x: 1, y: 0, z: 0 },
  );
  assert.ok(Math.abs(Math.abs(across.z) - 1) <= 1e-9, `${across.z}`);
  assert.deepEqual(turned.mainRotor!.position, rest.mainRotor!.position);
  // The tail rotor's axis stays the body's +X.
  const spin: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    turned.tailRotor!.rotation,
    { x: 0, y: 1, z: 0 },
  );
  assert.ok(spin.x > 1 - 1e-9, `${spin.x}`);
});
