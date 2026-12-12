import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { prepareStandPosture } from "../../locomotion/prepareStandPosture";
import type { IKneelKeys } from "./IKneelKeys";
import { solveKneelKeys } from "./solveKneelKeys";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("solveKneelKeys", () => {
  const add = (a: IAutoMovieVector3, b: IAutoMovieVector3): IAutoMovieVector3 => ({
    x: a.x + b.x,
    y: a.y + b.y,
    z: a.z + b.z,
  });
  const distance = (a: IAutoMovieVector3, b: IAutoMovieVector3): number =>
    Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const prepare = async (): Promise<{ body: IAutoMovieMotionHumanBody; standing: IAutoMovieMotionHumanPosture }> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    return { body, standing: prepareStandPosture(body)({ x: 0, y: 0, z: 0 }, 0) };
  };

  test("kneels the left hip a thigh over its knee, the knee a shank radius over the floor", async () => {
    const { body, standing } = await prepare();
    const solved: IKneelKeys = requireMotionValue(solveKneelKeys(body, standing, "one", "left"));
    // Standing, the knee coming down, and its landing.
    assert.equal(solved.keys.length, 3);
    assert.equal(solved.keys[0]!.root, standing.root);
    assert.deepEqual(solved.keys[2], solved.keys[1]);
    const hip: IAutoMovieVector3 = add(solved.keys[1]!.root, solved.rest.left);
    const knee: IAutoMovieVector3 = add(solved.pivot, solved.rest.left);
    assert.ok(Math.abs(hip.y - (body.measure.shankRadius + body.measure.thigh)) <= 1e-12);
    assert.ok(distance(hip, { ...knee, y: knee.y + body.measure.thigh }) <= 1e-12);
    // The kneeling foot tucks behind its knee on its toes; the front foot
    // keeps its standing toes' joint.
    const back = solved.keys[1]!.feet.left;
    assert.ok(back.pitch < 0 && back.at.z < knee.z && Math.abs(back.at.x - knee.x) <= 1e-12);
    const front = solved.keys[1]!.feet.right;
    assert.equal(front.at.x, solved.keys[0]!.feet.right.at.x);
    assert.equal(front.at.z, solved.keys[0]!.feet.right.at.z);
    assert.ok(solved.extension > 0 && solved.extension <= 1);
  });

  test("adds the second knee's key, then the seated-back key a thigh from the knee", async () => {
    const { body, standing } = await prepare();
    const both: IKneelKeys = requireMotionValue(solveKneelKeys(body, standing, "both", "left"));
    assert.equal(both.keys.length, 4);
    assert.deepEqual(both.keys[3]!.root, both.keys[1]!.root);
    assert.ok(both.keys[3]!.feet.right.pitch < 0);
    const sit: IKneelKeys = requireMotionValue(solveKneelKeys(body, standing, "sitBack", "left"));
    assert.equal(sit.keys.length, 5);
    assert.deepEqual(sit.keys.slice(0, 4), both.keys);
    const knee: IAutoMovieVector3 = add(sit.pivot, sit.rest.left);
    const seated: IAutoMovieVector3 = add(sit.keys[4]!.root, sit.rest.left);
    assert.ok(Math.abs(distance(seated, knee) - body.measure.thigh) <= 1e-12);
    assert.ok(seated.y < add(sit.keys[1]!.root, sit.rest.left).y);
  });

  test("kneels over a named floor point", async () => {
    const { body, standing } = await prepare();
    const lunge: IKneelKeys = requireMotionValue(solveKneelKeys(body, standing, "one", "right"));
    const hip: IAutoMovieVector3 = add(lunge.keys[1]!.root, lunge.rest.right);
    const at: IAutoMovieVector3 = { x: hip.x, y: 0, z: hip.z - 0.05 };
    const named: IKneelKeys = requireMotionValue(solveKneelKeys(body, standing, "one", "right", at));
    const placed: IAutoMovieVector3 = add(named.keys[1]!.root, named.rest.right);
    assert.ok(Math.abs(placed.x - at.x) <= 1e-12 && Math.abs(placed.z - at.z) <= 1e-12);
    assert.ok(Math.abs(placed.y - hip.y) <= 1e-12);
  });
});
