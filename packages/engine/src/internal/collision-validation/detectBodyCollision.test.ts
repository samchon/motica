import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieBody, IAutoMovieCollisionActor, IAutoMovieKeyframe, IAutoMovieTransform } from "@automovie/interface";

import { staticActor } from "../test/engine/staticActor";
import { detectBodyCollision } from "./detectBodyCollision";

// Actor A spans (0,0,0)-(1,0,0) and actor B spans (0.5,y,0)-(0.5,y+0.4,0), both
// of radius 0.2. At y = 0.1 the centrelines are 0.1 apart, a 0.3 m overlap.
const A = (body?: IAutoMovieBody): IAutoMovieCollisionActor =>
  staticActor({ node: "A", a: { x: 0, y: 0, z: 0 }, b: { x: 1, y: 0, z: 0 }, radius: 0.2, body });
const B = (y: number, body?: IAutoMovieBody): IAutoMovieCollisionActor =>
  staticActor({ node: "B", a: { x: 0.5, y, z: 0 }, b: { x: 0.5, y: y + 0.4, z: 0 }, radius: 0.2, body });
const root = (height: number): IAutoMovieTransform => ({
  translation: { x: 0, y: height, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
});

describe("detectBodyCollision", (): void => {
  test("warns once per sampled overlapping frame and responds with a zero static impulse", (): void => {
    const hit = detectBodyCollision({
      a: A({ mass: 2, centerOfMass: null, friction: 0.5, restitution: 0 }),
      b: B(0.1, { mass: 3, centerOfMass: null, restitution: 0 }),
      sampleRate: 1,
      gainDegPerImpulse: 5,
    });
    // One second at 1 Hz samples t = 0 and t = 1.
    assert.ok(hit.validation.success);
    assert.equal(hit.validation.warnings?.length, 2);
    assert.deepEqual(hit.events.map(({ kind, actor, target }) => [kind, actor, target]), [
      ["contact", "A", "B"],
      ["contact", "A", "B"],
    ]);
    assert.ok(hit.response !== null && vclose(hit.response.impact.impulse, { x: 0, y: 0, z: 0 }));
  });

  test("stays quiet for separated actors", (): void => {
    const apart = detectBodyCollision({ a: A(), b: B(5) });
    assert.ok(apart.validation.success);
    assert.equal(apart.validation.warnings?.length ?? 0, 0);
    assert.deepEqual(apart.events, []);
    assert.equal(apart.response, null);
  });

  test("keeps events but suppresses warnings and response under a physics intent", (): void => {
    const intended = detectBodyCollision({
      a: A({ mass: 2, centerOfMass: null, restitution: 0 }),
      b: B(0.1),
      sampleRate: 1,
      physicsIntent: "choreographed",
    });
    assert.ok(intended.validation.success && (intended.validation.warnings?.length ?? 0) === 0);
    assert.equal(intended.events.length, 2);
    assert.equal(intended.response, null);
  });

  test("responds along the fallback normal when the capsules share an endpoint", (): void => {
    const unit: IAutoMovieBody = { mass: 1, centerOfMass: null, restitution: 0 };
    const shared = detectBodyCollision({
      a: A(unit),
      b: staticActor({ node: "B", a: { x: 0, y: 0, z: 0 }, b: { x: 0, y: 0, z: 1 }, radius: 0.2, body: unit }),
      sampleRate: 1,
    });
    assert.ok(shared.validation.success && (shared.validation.warnings?.length ?? 0) > 0);
    assert.notEqual(shared.response, null);
  });

  test("refuses a non-positive sample rate", (): void => {
    const zero = detectBodyCollision({ a: A(), b: B(5), sampleRate: 0 });
    assert.ok(!zero.validation.success);
    assert.deepEqual(zero.validation.errors.map(({ kind, path }) => [kind, path]), [["range", "$input.sampleRate"]]);
  });

  test("conserves momentum for a rising 2 kg capsule against a static 3 kg one", (): void => {
    // A closes at 0.1 m/s on B. The reduced mass 2 * 3 / 5 = 1.2 kg gives the
    // impulse (1 + e) * 0.12 for the restitution product e: 0.8 * 0.75 = 0.6
    // gives 0.192 and 0 gives 0.12, then vA = 0.1 - j / 2 and vB = j / 3.
    for (const [ra, rb, kind, impulse, va, vb] of [
      [0.8, 0.75, "bounce", 0.192, 0.004, 0.064],
      [0, 0, "deflect", 0.12, 0.04, 0.04],
    ] satisfies [number, number, string, number, number, number][]) {
      const moving: IAutoMovieCollisionActor = A({ mass: 2, centerOfMass: null, restitution: ra });
      const first: IAutoMovieKeyframe = moving.motion.keyframes[0]!;
      moving.motion = {
        ...moving.motion,
        keyframes: [
          { ...first, time: 0, pose: { ...first.pose, root: root(0) } },
          { ...first, time: 1, pose: { ...first.pose, root: root(0.1) } },
        ],
      };
      const result = detectBodyCollision({
        a: moving,
        b: staticActor({
          node: "B",
          a: { x: 0, y: 0.3, z: 0 },
          b: { x: 1, y: 0.3, z: 0 },
          radius: 0.2,
          body: { mass: 3, centerOfMass: null, restitution: rb },
        }),
        sampleRate: 1,
      });
      const response = result.response;
      assert.ok(result.validation.success && result.events.length === 2 && response !== null, kind);
      assert.equal(response.impact.kind, kind);
      assert.ok(vclose(response.impact.impulse, { x: 0, y: impulse, z: 0 }), kind);
      assert.ok(vclose(response.impact.velocityA, { x: 0, y: va, z: 0 }), kind);
      assert.ok(vclose(response.impact.velocityB, { x: 0, y: vb, z: 0 }), kind);
      assert.ok(Math.abs(2 * response.impact.velocityA.y + 3 * response.impact.velocityB.y - 0.2) < 1e-9, kind);
    }
  });
});
