import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieHumanBindBone, IAutoMovieHumanBonePlacement, IAutoMoviePolygonBodyCue } from "@automovie/interface";
import * as THREE from "three";

import { createHumanPolygonFixture } from "../test/human/createHumanPolygonFixture";
import { prepareHumanPolygonPresentation } from "./prepareHumanPolygonPresentation";

const fixture: ReturnType<typeof createHumanPolygonFixture> = createHumanPolygonFixture();
const bones: Map<string, IAutoMovieHumanBindBone> = new Map(fixture.bones.map((bone: IAutoMovieHumanBindBone): [string, IAutoMovieHumanBindBone] => [bone.bone, bone]));
const emitted: Set<string> = new Set(bones.keys());
const pose: { posed: IAutoMovieHumanBonePlacement[] } = { posed: fixture.posed };
const quarterZ: IAutoMoviePolygonBodyCue["rotation"] = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 };

function prepare(cues: IAutoMoviePolygonBodyCue[]): ReturnType<typeof prepareHumanPolygonPresentation> {
  return prepareHumanPolygonPresentation({ subject: "actor", cues, poseAt: (): typeof pose => pose }, bones, emitted);
}

function sampler(cues: IAutoMoviePolygonBodyCue[]): (seconds: number) => typeof pose {
  const prepared: ReturnType<typeof prepare> = prepare(cues);
  assert(prepared.success);
  return (seconds: number): typeof pose => {
    const sampled: ReturnType<(typeof prepared)["value"]> = prepared.value(seconds);
    assert(sampled.success);
    return sampled.value;
  };
}

function placed(posed: readonly IAutoMovieHumanBonePlacement[], bone: string): IAutoMovieHumanBonePlacement | undefined {
  return posed.find((placement: IAutoMovieHumanBonePlacement): boolean => placement.bone === bone);
}

describe("prepareHumanPolygonPresentation", (): void => {
  test("passes the evaluated pose through before the first cue and for other subjects' cues", (): void => {
    assert.equal(sampler([])(3), pose);
    assert.equal(sampler([{ kind: "bend", subject: "other", bone: "neck", at: 0, duration: 1, rotation: quarterZ }])(3), pose);
    assert.equal(sampler([{ kind: "bend", subject: "actor", bone: "neck", at: 1, duration: 1, rotation: quarterZ }])(0.5), pose);
  });

  test("bends a subtree about its root joint, eased linearly through the cue's duration", (): void => {
    const sample: ReturnType<typeof sampler> = sampler([{ kind: "bend", subject: "actor", bone: "neck", at: 1, duration: 1, rotation: quarterZ }]);
    // The head sits 0.1 m above the neck; a quarter turn about +Z swings it to -X.
    const done: IAutoMovieHumanBonePlacement | undefined = placed(sample(2).posed, "head");
    assert.ok(done !== undefined);
    assert.ok(new THREE.Vector3(done.position.x, done.position.y, done.position.z).distanceTo(new THREE.Vector3(-0.1, 1.5, 0)) < 1e-12);
    assert.ok(new THREE.Quaternion(done.rotation.x, done.rotation.y, done.rotation.z, done.rotation.w).angleTo(new THREE.Quaternion(quarterZ.x, quarterZ.y, quarterZ.z, quarterZ.w)) < 1e-12);
    const half: IAutoMovieHumanBonePlacement | undefined = placed(sample(1.5).posed, "head");
    assert.ok(half !== undefined);
    const s: number = 0.1 * Math.SQRT1_2;
    assert.ok(new THREE.Vector3(half.position.x, half.position.y, half.position.z).distanceTo(new THREE.Vector3(-s, 1.5 + s, 0)) < 1e-12);
    // Bones outside the subtree keep their placement objects.
    assert.equal(placed(sample(2).posed, "hips"), placed(pose.posed, "hips"));
  });

  test("refuses unknown targets, negative timing, overlapping subtrees and non-unit rotations", (): void => {
    const bend = (bone: IAutoMoviePolygonBodyCue["bone"], at: number, rotation: IAutoMoviePolygonBodyCue["rotation"] = quarterZ): IAutoMoviePolygonBodyCue => ({ kind: "bend", subject: "actor", bone, at, duration: 1, rotation });
    const cases: readonly (readonly [IAutoMoviePolygonBodyCue[], RegExp])[] = [
      [[bend("upperChest", 0)], /Unsupported polygon cue target: upperChest/u],
      [[bend("neck", -1)], /Invalid polygon cue timing: neck/u],
      [[bend("neck", 0), bend("head", 1)], /Overlapping polygon cue subtree: head/u],
      [[bend("neck", 0, { x: 0, y: 0, z: 0, w: 2 })], /Invalid polygon rotation: neck/u],
    ];
    for (const [cues, diagnostic] of cases) {
      const prepared: ReturnType<typeof prepare> = prepare(cues);
      assert.equal(prepared.success, false);
      assert.match(prepared.errors[0]!.reason, diagnostic);
      assert.equal(prepared.errors[0]!.performer, "actor");
    }
    const partial: ReturnType<typeof prepare> = prepare([bend("neck", 0), bend("head", 1)]);
    assert.equal(partial.success, false);
    assert.equal(partial.errors[0]!.path, "$input.cues[1].bone");
    assert.deepEqual(partial.errors[0]!.value, { cueSeconds: 1, observed: "head" });
    assert.deepEqual(partial.value(2).value, sampler([bend("neck", 0)])(2));
  });

  test("stops on a cyclic registered skeleton branch", (): void => {
    const cyclic: Map<string, IAutoMovieHumanBindBone> = new Map(bones);
    cyclic.set("neck", { ...bones.get("neck")!, parent: "head" });
    assert.throws(() => prepareHumanPolygonPresentation({
      subject: "actor",
      cues: [{ kind: "bend", subject: "actor", bone: "neck", at: 0, duration: 0, rotation: quarterZ }],
      poseAt: (): typeof pose => pose,
    }, cyclic, emitted), /Cyclic polygon skeleton branch: neck/u);
  });
});
