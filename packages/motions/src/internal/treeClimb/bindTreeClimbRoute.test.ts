import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineGravity } from "@automovie/engine";

import { bindTreeClimbRoute } from "./bindTreeClimbRoute";
import type { IHold } from "./tree-climb-route/IHold";
import type { ITree } from "./tree-limbs/ITree";

import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { ITreeClimbRouteBody } from "./bind-tree-climb-route/ITreeClimbRouteBody";
import type { IRoute } from "./tree-climb-route/IRoute";

// The branch bears 600 N half its 2 m out, so 600·1/out newtons at `out`.
const TREE: ITree = {
  subject: "oak",
  bole: { foot: { x: 0, y: 0, z: 0 }, radius: 0.3 },
  branches: [{
    index: 0,
    site: "branch0",
    root: { x: 0.3, y: 2, z: 0 },
    direction: { x: 1, y: 0, z: 0 },
    length: 2,
    radius: 0.08,
    load: 600,
    seat: { x: 0.75, y: 2.08, z: 0 },
  }],
};
const BODY: ITreeClimbRouteBody = { massModel: { mass: 80 } };
const WEIGHT: number = 80 * AutoMovieEngineGravity.STANDARD;

function hold(part: IHold["part"], out?: number): IHold {
  return {
    part,
    kind: part.endsWith("Hand") ? "grip" : "bear",
    key: `${part}Key`,
    point: { x: 0, y: 0, z: 0 },
    normal: { x: 0, y: 1, z: 0 },
    ...(out === undefined ? {} : { branch: { index: 0, out } }),
  };
}

test("binds each stance's holds as prop contacts on the tree, one beat each", () => {
  const holds: IHold[] = [hold("leftFoot"), hold("leftHand", 0.5)];
  const route: IRoute = requireMotionValue(bindTreeClimbRoute(BODY, TREE, [{ holds, event: "reach" }]));
  assert.equal(route.stances.length, 1);
  assert.equal(route.stances[0]!.event, "reach");
  assert.equal(route.stances[0]!.duration, 0.6);
  assert.deepEqual(route.stances[0]!.contacts, [
    { part: "leftFoot", kind: "bear", target: { kind: "prop", subject: "oak", point: "leftFootKey" } },
    { part: "leftHand", kind: "grip", target: { kind: "prop", subject: "oak", point: "leftHandKey" } },
  ]);
  assert.deepEqual(route.staged, holds);
});

test("shares the weight evenly over the stance's holds against the branch's lever limit", () => {
  // Two holds carry 392 N each; at 1.2 m out the branch bears 500 N.
  assert.equal(requireMotionValue(bindTreeClimbRoute(BODY, TREE, [{ holds: [hold("leftFoot", 1.2), hold("rightFoot", 1.2)], event: "stand" }])).stances.length, 1);
  // One hold carries all 785 N; at 1.2 m out that exceeds the 500 N limit.
  const refusal: ReturnType<typeof bindTreeClimbRoute> = bindTreeClimbRoute(
    BODY, TREE, [{ holds: [hold("seat", 1.2)], event: "sit" }],
  );
  assert.ok(!refusal.success);
  assert.equal(refusal.value, null);
  assert.equal(refusal.errors[0]!.axis, "branch");
  assert.equal(refusal.errors[0]!.value, 0);
  assert.ok(WEIGHT > 500 && WEIGHT / 2 < 500);
});

test("puts no limit on holds off the branches", () => {
  assert.equal(requireMotionValue(bindTreeClimbRoute({ massModel: { mass: 500 } }, TREE, [{ holds: [hold("leftFoot")], event: "ground" }])).stances.length, 1);
});

test("keeps the complete stance before an overload without its refused contact or later exit", (): void => {
  const holds: IHold[] = [hold("leftFoot", 1.2), hold("rightFoot", 1.2)];
  const result: ReturnType<typeof bindTreeClimbRoute> = bindTreeClimbRoute(BODY, TREE, [
    { holds, event: "stand" },
    { holds: [hold("seat", 1.2)], event: "sit" },
    { holds: [hold("leftFoot")], event: "ground" },
  ]);
  assert.ok(!result.success);
  assert.equal(result.errors[0]!.path, "branch");
  assert.ok(result.value !== null);
  assert.deepEqual(result.value.stances.map(({ event }: IRoute["stances"][number]): string | undefined => event), ["stand"]);
  assert.deepEqual(result.value.staged, holds);
});
