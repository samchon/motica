import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type {
  IAutoMoviePhysicalJoint,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineXpbdArticulation } from "../../physics/AutoMovieEngineXpbdArticulation";
import type { AutoMovieEngineXpbdBody } from "../../physics/AutoMovieEngineXpbdBody";
import type { AutoMovieEngineXpbdJoint } from "../../physics/AutoMovieEngineXpbdJoint";
import { XpbdWorldRuntime } from "../xpbd-world/XpbdWorldRuntime";
import { buildXpbdArticulationForest } from "./buildXpbdArticulationForest";
import { prepareXpbdArticulationImpulse } from "./prepareXpbdArticulationImpulse";

describe("buildXpbdArticulationForest", () => {
  it("retains the first parent and routes cycles and kinematic children to loops", () => {
    const world: XpbdWorldRuntime = runtime();
    const root: AutoMovieEngineXpbdBody = makeBody(world, true);
    const middle: AutoMovieEngineXpbdBody = makeBody(world, true);
    const end: AutoMovieEngineXpbdBody = makeBody(world, true);
    const held: AutoMovieEngineXpbdBody = makeBody(world, false);
    const joints: AutoMovieEngineXpbdJoint[] = [
      world.createJoint(JOINT, root, middle),
      world.createJoint(JOINT, middle, end),
      world.createJoint(JOINT, end, root),
      world.createJoint(JOINT, held, end),
      world.createJoint(JOINT, middle, held),
    ];
    assert.deepEqual(joints.map(({ handle }) => handle), [4, 5, 6, 7, 8]);
    const forest: AutoMovieEngineXpbdArticulation.IForest =
      buildXpbdArticulationForest(joints);
    assert.deepEqual(forest.loops.map(({ handle }) => handle), [6, 7, 8]);
    assert.deepEqual(forest.roots.map(({ body }) => body.handle), [0, 3]);
    assert.deepEqual(
      forest.rootsByHandle.map((node) => node?.body.handle),
      [0, 0, 0, 3],
    );
    const tree: AutoMovieEngineXpbdArticulation.ITree = forest.roots[0]!.readTree!();
    assert.deepEqual(tree.states.map(({ body }) => body.handle), [0, 1, 2]);
    assert.deepEqual(tree.edges.map(({ parent, child }) => [parent, child]), [[0, 1], [1, 2]]);
  });
});

describe("prepareXpbdArticulationImpulse", () => {
  it("responds to an unjoined dynamic body, skips a kinematic one and refuses singular inertia", () => {
    let forestReads: number = 0;
    const forest: AutoMovieEngineXpbdArticulation.IForest =
      buildXpbdArticulationForest([]);
    const strike = prepareXpbdArticulationImpulse(() => {
      forestReads++;
      return forest;
    });
    const world: XpbdWorldRuntime = runtime();
    const body: AutoMovieEngineXpbdBody = makeBody(world, true);
    const held: AutoMovieEngineXpbdBody = makeBody(world, false);
    assert(strike(body, ZERO, { x: 4, y: 0, z: 0 }).success);
    assert(strike(held, ZERO, { x: 4, y: 0, z: 0 }).success);
    assert.deepEqual(body.velocity, { x: 2, y: 0, z: 0 });
    assert.deepEqual(held.velocity, ZERO);
    assert.equal(forestReads, 1);

    // A body with no mass set: its inverse inertia is singular.
    const singular: AutoMovieEngineXpbdBody = world.createBody(true, FRAME);
    const rejected = strike(singular, ZERO, { x: 4, y: 0, z: 0 });
    assert(!rejected.success);
    assert.equal(rejected.value, null);
    assert.equal(rejected.errors[0]?.reason, "A struck articulation has a singular inertia");
    assert.equal(rejected.errors[0]?.path, "$input.impulse.body");
    assert.deepEqual(rejected.errors[0]?.location?.point, ZERO);
    assert.deepEqual(singular.velocity, ZERO);
  });
});

const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const FRAME: IAutoMovieRigidTransform = { position: ZERO, rotation: IDENTITY };
const JOINT: IAutoMoviePhysicalJoint = {
  id: "pivot",
  parent: "base",
  child: "link",
  parentFrame: FRAME,
  childFrame: FRAME,
  axes: [],
};

/** An empty world runtime whose joints stay unadopted, as bare joints are. */
function runtime(): XpbdWorldRuntime {
  return new XpbdWorldRuntime(
    {
      gravity: ZERO,
      bodies: [],
      colliders: [],
      joints: [],
      timestep: 1 / 60,
      allowedError: 0.001,
      contactFrequency: 30,
      adoptJoint: (): void => undefined,
    },
    ZERO,
  );
}

function makeBody(world: XpbdWorldRuntime, dynamic: boolean): AutoMovieEngineXpbdBody {
  const body: AutoMovieEngineXpbdBody = world.createBody(dynamic, FRAME);
  body.bodyMass = 2;
  body.inertia = { x: 2, y: 3, z: 4 };
  return body;
}
