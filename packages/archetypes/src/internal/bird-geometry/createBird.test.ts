import { AutoMovieEngineEntity, AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieResult,
  IAutoMovieArticulatedRig,
  IAutoMovieEffector,
  IAutoMovieEntity,
  IAutoMovieModelPart,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieArchetypeBird } from "../../animals/AutoMovieArchetypeBird";
import { createBird } from "./createBird";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The model's own placement: the entity's root at the world origin. */
const ROOT: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};

/** The wings, each mirrored. */
const SIDES = ["left", "right"] as const;

test("reports all invalid independent pigeon dimensions at the public entry", (): void => {
  const result = AutoMovieArchetypeBird.create({ length: 0, mass: 0, span: 0 });
  assert.equal(result.success, false);
  assert.deepEqual(result.errors.map((error) => error.path).sort(), [
    "$input.length",
    "$input.mass",
    "$input.span",
  ]);
});

test("draws the rock pigeon's band middles unseeded and lays the arm wing on Johnston's humerus and ulna", (): void => {
  const bird = requireArchetypeFixture(createBird({}));
  // All About Birds: length 0.30 to 0.36 m, wingspan 0.50 to 0.67 m, 265 to 380 g.
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(bird.dimensions).map(([k, v]) => [k, Math.round(v * 1e6) / 1e6]),
    ),
    { length: 0.33, span: 0.585, mass: 0.3225 },
  );
  // At the band's middle the bones are Johnston's means: 45.4 mm and 54.9 mm.
  for (const side of SIDES) {
    const shoulder: IAutoMovieVector3 = bird.affordance(`${side}Shoulder`).frame.translation;
    const wrist: IAutoMovieVector3 = bird.affordance(`${side}Wrist`).frame.translation;
    assert.ok(Math.abs(Math.abs(wrist.x - shoulder.x) - (0.0454 + 0.0549)) <= 1e-12);
  }
});

test("is an entity whose shoulders swing 90 degrees each way and whose wrists ride them", (): void => {
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(requireArchetypeFixture(createBird({})));
  const bone = (id: string): IAutoMovieArticulatedRig.IBone<string> =>
    entity.rig.bones.find(({ bone }) => bone === id)!;
  for (const side of SIDES) {
    const shoulder = bone(`${side}Shoulder`);
    const wrist = bone(`${side}Wrist`);
    assert.deepEqual(
      [shoulder.joint.type, shoulder.joint.type === "revolute" ? shoulder.joint.limit : null],
      ["revolute", { type: "range", min: -90, max: 90 }],
    );
    assert.deepEqual(
      [wrist.parent, wrist.joint.type, wrist.joint.type === "revolute" ? wrist.joint.limit : null],
      [`${side}Shoulder`, "revolute", { type: "range", min: 0, max: 90 }],
    );
  }
});

/**
 * @evidence contracts/development/testing.md#independent-expectations Table 2's 58.1 and 31.7 mm rest bones determine the two chain spans in the middle of the length band. The authored ground plane is Y=0.
 */
test("gives each leg the measured bars and a sole the walking law can place", (): void => {
  const bird: Extract<ReturnType<typeof AutoMovieArchetypeBird.create>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(createBird({}));
  const entity: IAutoMovieEntity = AutoMovieArchetypeBird.entity(bird);
  const rest: IAutoMovieEntity.IPosed = AutoMovieEngineEntity.prepare(entity).pose({
    root: ROOT,
    links: {},
    travels: {},
  });
  assert.equal(entity.effectors.length, 2);
  for (const side of SIDES) {
    const [knee, hock, foot] = [`${side}Knee`, `${side}Hock`, `${side}Foot`];
    const chain: readonly string[] = entity.effectors.find(
      (effector: IAutoMovieEffector): boolean => effector.id === foot,
    )!.chain;
    assert.deepEqual(chain, [knee, hock, foot]);
    const lengths: readonly number[] = [0.0581, 0.0317];
    for (let step: number = 0; step < 2; ++step) {
      const a: IAutoMovieVector3 = rest.links[chain[step]!]!.position;
      const b: IAutoMovieVector3 = rest.links[chain[step + 1]!]!.position;
      assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) - lengths[step]!) < 1e-12);
    }
    assert.ok(Math.abs(rest.effectors[foot]!.position.y) < 1e-12);
  }
});

test("lays each hand wing under its arm wing and turns it about their shared normal, so a swept hand slides under the arm", (): void => {
  const bird = requireArchetypeFixture(createBird({}));
  for (const side of SIDES) {
    const arm: IAutoMovieModelPart = bird.parts.find(({ id }) => id === `${side}-arm-wing`)!;
    assert.ok(
      arm.transform !== null &&
        arm.geometry.type === "primitive" &&
        arm.geometry.shape.type === "box",
    );
    const underside: number = arm.transform.translation.y - arm.geometry.shape.height / 2;
    const hand: readonly IAutoMovieVector3[] = bird.convexCells.get(`${side}-hand-wing`)!.points;
    assert.ok(Math.max(...hand.map(({ y }) => y)) <= underside + 1e-12, `${side} hand wing under the arm wing`);
    // The wrist turns about its frame's +Y, which is the plates' normal, so every sweep keeps the hand in its own plane.
    const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      bird.affordance(`${side}Wrist`).frame.rotation,
      { x: 0, y: 1, z: 0 },
    );
    assert.ok(Math.abs(Math.abs(normal.y) - 1) <= 1e-12, `${side} wrist axis normal to the wing`);
  }
});

test("raises each wing on a positive shoulder travel and sweeps each hand back on a positive wrist travel", (): void => {
  const prepared = AutoMovieEngineEntity.prepare(AutoMovieEngineEntity.fromModel(requireArchetypeFixture(createBird({}))));
  const rest = prepared.pose({ root: ROOT, links: {}, travels: {} }).links;
  for (const side of SIDES) {
    const raised = prepared.pose({
      root: ROOT,
      links: {},
      travels: { [`${side}Shoulder`]: 40 },
    }).links;
    assert.ok(
      raised[`${side}Wrist`]!.position.y > rest[`${side}Wrist`]!.position.y + 0.05,
      `${side} wrist rises`,
    );
    const tucked = prepared.pose({
      root: ROOT,
      links: {},
      travels: { [`${side}Wrist`]: 60 },
    }).links;
    // The wrist frame's +X runs out along the hand; tucked, it points back.
    const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      tucked[`${side}Wrist`]!.rotation,
      { x: 1, y: 0, z: 0 },
    );
    assert.ok(along.z < -0.8, `${side} hand sweeps back: ${along.z}`);
  }
});
