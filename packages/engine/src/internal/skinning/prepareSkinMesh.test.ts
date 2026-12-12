import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMesh, IAutoMovieResolvedBone } from "@automovie/interface";

import { prepareResolvePose } from "../pose-resolution/prepareResolvePose";
import { HELPER_TEST_SKELETON } from "../test/helper-joints/HELPER_TEST_SKELETON";
import { prepareSkinMesh } from "./prepareSkinMesh";
import { prepareSkinMeshInto } from "./prepareSkinMeshInto";

const S: number = Math.SQRT1_2;

function resolved(x: number, y: number, z: number, yaw: boolean): IAutoMovieResolvedBone {
  const rotation = yaw ? { x: 0, y: S, z: 0, w: S } : { x: 0, y: 0, z: 0, w: 1 };
  return { bone: "hips", localRotation: rotation, worldPosition: { x, y, z }, worldRotation: rotation };
}

function close(actual: readonly number[], expected: readonly number[]): void {
  assert.equal(actual.length, expected.length);
  for (const [i, value] of expected.entries()) assert.ok(Math.abs(actual[i]! - value) <= 1e-12, `[${i}]: received ${actual[i]}, expected ${value}`);
}

// One vertex at (1, 1, 0), bound wholly to the hips, with a +x morph target.
function mesh(method: "linear" | "dual-quaternion"): IAutoMovieMesh {
  return {
    positions: [1, 1, 0],
    normals: null,
    uvs: null,
    indices: null,
    skin: { joints: ["hips"], boneIndices: [0, 0, 0, 0], weights: [1, 0, 0, 0], method },
    targets: [{ name: "wide", positions: [1, 0, 0], normals: null }],
  };
}

describe("prepareSkinMesh", () => {
  /**
   * @evidence contracts/development/common.md#meaningful-documentation A projection requests the outer vertices in reverse order.
   * @evidence contracts/development/testing.md#behavioral-verification Apply a sparse morph and a translation with each skin method.
   * @evidence contracts/development/testing.md#independent-expectations The selected corners move one metre up and the last moves a further metre right. The intervening buffer entries must retain their sentinel.
   */
  for (const method of ["linear", "dual-quaternion"] as const)
    test(`writes only the requested original offsets for ${method}`, (): void => {
      const source: IAutoMovieMesh = mesh(method);
      source.positions = [0, 0, 0, 1, 0, 0, 0, 0, 1];
      source.skin!.boneIndices = Array<number>(12).fill(0);
      source.skin!.weights = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
      source.targets![0]!.indices = [2];
      const out: Float64Array = new Float64Array(9).fill(-1);
      prepareSkinMeshInto(source, [resolved(0, 0, 0, false)])(
        [resolved(0, 1, 0, false)], out, [1], undefined, Int32Array.of(2, 0),
      );
      assert.deepEqual([...out], [0, 1, 0, -1, -1, -1, 1, 1, 1]);
    });

  for (const method of ["linear", "dual-quaternion"] as const)
    test(`carries each vertex with its bone by ${method} blending`, () => {
      const skin = prepareSkinMesh(mesh(method), [resolved(0, 1, 0, false)]);
      // A quarter turn about +y carries the offset (1, 0, 0) to (0, 0, -1).
      close(skin([resolved(0, 1, 0, true)]), [0, 1, -1]);
      // The morph moves the vertex to (2, 1, 0) before skinning.
      close(skin([resolved(0, 1, 0, true)], [1]), [0, 1, -2]);
    });

  test("refuses a mesh without a skin", () => {
    assert.throws(() => prepareSkinMesh({ ...mesh("linear"), skin: null }, []), /needs a mesh with a skin/);
  });

  test("evaluates roll helpers and writes directly into a caller Float64Array buffer", () => {
    const restBone: IAutoMovieResolvedBone = {
      bone: "leftUpperArm",
      localRotation: { x: 0, y: 0, z: 0, w: 1 },
      worldPosition: { x: 0, y: 1, z: 0 },
      worldRotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const twistedBone: IAutoMovieResolvedBone = {
      bone: "leftUpperArm",
      localRotation: { x: 0, y: S, z: 0, w: S },
      worldPosition: { x: 0, y: 1, z: 0 },
      worldRotation: { x: 0, y: S, z: 0, w: S },
    };
    const helperMesh: IAutoMovieMesh = {
      positions: [1, 1, 0],
      normals: null,
      uvs: null,
      indices: null,
      skin: {
        joints: ["leftUpperArm", "leftUpperArmTwist"],
        rollHelpers: [
          {
            name: "leftUpperArmTwist",
            parent: "leftUpperArm",
            source: "leftUpperArm",
            rest: {
              translation: { x: 0, y: 0, z: 0 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
              scale: { x: 1, y: 1, z: 1 },
            },
            rollAxis: "y",
            weight: -1,
          },
        ],
        boneIndices: [1, 0, 0, 0],
        weights: [1, 0, 0, 0],
        method: "dual-quaternion",
      },
    };
    const skinInto = prepareSkinMeshInto(helperMesh, [restBone]);
    const out = new Float64Array(3);
    skinInto([twistedBone], out);
    // weight -1 cancels 100% of pure Y twist on the helper, keeping the vertex at (1, 1, 0).
    close(Array.from(out), [1, 1, 0]);
  });
});

describe("prepareSkinMeshInto with skeleton helpers", () => {
  const resolve = prepareResolvePose(HELPER_TEST_SKELETON);
  const rest: IAutoMovieResolvedBone[] = resolve({ skeleton: HELPER_TEST_SKELETON.id, root: null, joints: [] });
  // The tongue root rests at (0, 1.58, 0.03) on the jaw and its tip 0.05 ahead.
  // One vertex on the root, one on the tip and one 0.01 past the tip.
  const tongue: IAutoMovieMesh = {
    positions: [0, 1.58, 0.03, 0, 1.58, 0.08, 0, 1.58, 0.09],
    normals: null,
    uvs: null,
    indices: null,
    skin: {
      joints: ["tongueRoot", "tongueTip"],
      boneIndices: [0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      weights: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    },
  };
  const skin = prepareSkinMeshInto(tongue, rest, HELPER_TEST_SKELETON.helpers);
  const out: Float64Array = new Float64Array(9);

  test("rests without helper poses", () => {
    close([...skin(rest, out)], tongue.positions);
  });

  test("slides a helper in its parent's frame and carries its child helper with it", () => {
    close([...skin(rest, out, undefined, [{ bone: "tongueRoot", flexion: null, abduction: null, twist: null, translation: { x: 0, y: 0, z: 0.004 } }])], [0, 1.58, 0.034, 0, 1.58, 0.084, 0, 1.58, 0.094]);
  });

  test("turns a helper's vertices about its origin", () => {
    const turned: number[] = [...skin(rest, out, undefined, [{ bone: "tongueTip", flexion: 30, abduction: null, twist: null }])];
    close(turned.slice(0, 6), tongue.positions.slice(0, 6));
    // Flexion turns about the tip's X axis: the 0.01 offset keeps its length
    // and leaves the sagittal plane's Z axis by 30 degrees.
    assert.ok(Math.abs(turned[6]!) <= 1e-12);
    assert.ok(Math.abs(Math.abs(turned[7]! - 1.58) - 0.01 * Math.sin(Math.PI / 6)) <= 1e-12);
    assert.ok(Math.abs(turned[8]! - 0.08 - 0.01 * Math.cos(Math.PI / 6)) <= 1e-12);
  });

  test("carries a helper with its parent bone", () => {
    const opened: IAutoMovieResolvedBone[] = resolve({ skeleton: HELPER_TEST_SKELETON.id, root: null, joints: [{ bone: "jaw", flexion: 20, abduction: null, twist: null }] });
    const moved: number[] = [...skin(opened, out)];
    // Every tongue vertex keeps its distance from the jaw origin at (0, 1.58, 0.01).
    for (let v: number = 0; v < 3; ++v) {
      const restDistance: number = Math.hypot(tongue.positions[3 * v + 1]! - 1.58, tongue.positions[3 * v + 2]! - 0.01);
      const movedDistance: number = Math.hypot(moved[3 * v]!, moved[3 * v + 1]! - 1.58, moved[3 * v + 2]! - 0.01);
      assert.ok(Math.abs(movedDistance - restDistance) <= 1e-12);
    }
    assert.ok(Math.abs(moved[4]! - 1.58) > 0.01);
  });
});

describe("prepareSkinMeshInto with scaled helpers", () => {
  const resolve = prepareResolvePose(HELPER_TEST_SKELETON);
  const rest: IAutoMovieResolvedBone[] = resolve({ skeleton: HELPER_TEST_SKELETON.id, root: null, joints: [] });
  // The tongue root rests at (0, 1.58, 0.03) on the jaw. One vertex on it 0.02
  // ahead and 0.01 up, and one shared evenly with the head.
  function tongue(method: "linear" | "dual-quaternion"): IAutoMovieMesh {
    return {
      positions: [0, 1.59, 0.05, 0, 1.59, 0.05],
      normals: null,
      uvs: null,
      indices: null,
      skin: {
        joints: ["tongueRoot", "head"],
        boneIndices: [0, 0, 0, 0, 0, 1, 0, 0],
        weights: [1, 0, 0, 0, 0.5, 0.5, 0, 0],
        method,
      },
    };
  }
  const swell = [{ bone: "tongueRoot" as const, flexion: null, abduction: null, twist: null, scale: { x: 1, y: 3, z: 2 } }];

  for (const method of ["linear", "dual-quaternion"] as const) {
    const skin = prepareSkinMeshInto(tongue(method), rest, HELPER_TEST_SKELETON.helpers);

    test(`scales a helper's skin about its origin along its axes by ${method} blending`, () => {
      // (0, 0.01, 0.02) from the origin becomes (0, 0.03, 0.04); the shared
      // vertex takes the mean of that and its unscaled place.
      close([...skin(rest, new Float64Array(6), undefined, swell)], [0, 1.61, 0.07, 0, 1.6, 0.06]);
    });

    test(`skins a unit scale exactly as no scale by ${method} blending`, () => {
      const opened: IAutoMovieResolvedBone[] = resolve({ skeleton: HELPER_TEST_SKELETON.id, root: null, joints: [{ bone: "jaw", flexion: 20, abduction: null, twist: null }] });
      const plain: number[] = [...skin(opened, new Float64Array(6), undefined, [{ bone: "tongueRoot", flexion: null, abduction: null, twist: null }])];
      const unit: number[] = [...skin(opened, new Float64Array(6), undefined, [{ bone: "tongueRoot", flexion: null, abduction: null, twist: null, scale: { x: 1, y: 1, z: 1 } }])];
      assert.deepEqual(unit, plain);
    });
  }

  test("scales along the helper's posed axes as it turns", () => {
    const skin = prepareSkinMeshInto(tongue("dual-quaternion"), rest, HELPER_TEST_SKELETON.helpers);
    const opened: IAutoMovieResolvedBone[] = resolve({ skeleton: HELPER_TEST_SKELETON.id, root: null, joints: [{ bone: "jaw", flexion: 20, abduction: null, twist: null }] });
    const scaled: number[] = [...skin(opened, new Float64Array(6), undefined, swell)];
    const plain: number[] = [...skin(opened, new Float64Array(6))];
    // The jaw turns the root and its vertex rigidly, so the vertex keeps its
    // offset's length from the root's posed origin, scaled or not.
    const origin: number[] = rootOf(opened);
    function reach(p: readonly number[]): number {
      return Math.hypot(p[0]! - origin[0]!, p[1]! - origin[1]!, p[2]! - origin[2]!);
    }
    assert.ok(Math.abs(reach(plain.slice(0, 3)) - Math.hypot(0.01, 0.02)) <= 1e-12);
    assert.ok(Math.abs(reach(scaled.slice(0, 3)) - Math.hypot(0.03, 0.04)) <= 1e-12);
  });

  function rootOf(bones: readonly IAutoMovieResolvedBone[]): number[] {
    // The jaw origin (0, 1.58, 0.01) carries the root 0.02 along its turned Z.
    const jaw: IAutoMovieResolvedBone = bones.find((b: IAutoMovieResolvedBone): boolean => b.bone === "jaw")!;
    const q = jaw.worldRotation;
    const z = { x: 2 * (q.x * q.z + q.w * q.y), y: 2 * (q.y * q.z - q.w * q.x), z: 1 - 2 * (q.x * q.x + q.y * q.y) };
    return [jaw.worldPosition.x + 0.02 * z.x, jaw.worldPosition.y + 0.02 * z.y, jaw.worldPosition.z + 0.02 * z.z];
  }
});
