import { AutoMovieEngineEntity, AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieEntity,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { createAircraft } from "./createAircraft";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The model's own placement: the entity's root at the world origin. */
const ROOT: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};

test("takes the Cessna 172S's dimensions and lays its wing and propeller to the POH", (): void => {
  const aircraft = requireArchetypeFixture(createAircraft({}));
  // AOPA and EASA: 8.28 m long, 11.00 m span, 2.72 m high; 744 to 1157 kg.
  assert.deepEqual(aircraft.dimensions, {
    length: 8.28,
    span: 11,
    height: 2.72,
    mass: (744 + 1157) / 2,
  });
  // POH section 1: 174 sq ft of wing over the span gives the chord.
  const wing = aircraft.parts.find(({ id }) => id === "wing")!.geometry;
  assert.ok(wing.type === "primitive" && wing.shape.type === "box");
  if (wing.type === "primitive" && wing.shape.type === "box") {
    assert.equal(wing.shape.width, 11);
    assert.ok(Math.abs(wing.shape.depth - (174 * 0.3048 ** 2) / 11) <= 1e-12);
  }
  // POH section 1: a 76 in propeller whose blade tip clears the ground by 11.25 in.
  const hub: IAutoMovieVector3 = aircraft.affordance("propeller").frame.translation;
  assert.ok(Math.abs(hub.y - 38 * 0.0254 - 11.25 * 0.0254) <= 1e-12);
  assert.equal(hub.x, 0);
  assert.ok(hub.z > 65 * 0.0254, "the propeller is ahead of the nose wheel");
});

test("is an entity whose propeller turns continuously about the body's +Z on the root", (): void => {
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(requireArchetypeFixture(createAircraft({})));
  const propeller: IAutoMovieArticulatedRig.IBone<string> = entity.rig.bones.find(
    ({ bone }) => bone === "propeller",
  )!;
  assert.deepEqual([propeller.parent, propeller.joint.type], ["root", "continuous"]);

  const prepared = AutoMovieEngineEntity.prepare(entity);
  const rest = prepared.pose({ root: ROOT, links: {}, travels: {} }).links.propeller!;
  const turned = prepared.pose({ root: ROOT, links: {}, travels: { propeller: 90 } }).links
    .propeller!;
  assert.deepEqual(turned.position, rest.position);
  // The hub's +Y is the body's +Z at any turn; a quarter turn takes its +X upright.
  for (const pose of [rest, turned]) {
    const spin: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(pose.rotation, {
      x: 0,
      y: 1,
      z: 0,
    });
    assert.ok(spin.z > 1 - 1e-9, `${spin.z}`);
  }
  const across: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(turned.rotation, {
    x: 1,
    y: 0,
    z: 0,
  });
  assert.ok(Math.abs(Math.abs(across.y) - 1) <= 1e-9, `${across.y}`);
});
