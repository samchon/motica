import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMeshMorphTarget, IAutoMovieViolationAppendSink } from "@automovie/interface";

import { validateMeshTargets } from "./validateMeshTargets";

function check(targets: object[], vertexCount: number = 1): unknown[][] {
  const items: unknown[][] = [];
  const out = { push: (kind: unknown, path: unknown, _: unknown, value: unknown): void => void items.push([kind, path, value]) };
  validateMeshTargets(targets as IAutoMovieMeshMorphTarget[], vertexCount, "$t", new Set(["jaw"]), out as unknown as IAutoMovieViolationAppendSink);
  return items;
}

const target = (over: object): object => ({ name: "smile", positions: [0, 0, 0], normals: null, ...over });
const driver = (bone: string, sources: number[]): object => ({
  bone,
  curve: { points: sources.map((source) => ({ source, weight: 0 })) },
});

describe("validateMeshTargets", (): void => {
  test("an undriven target with one delta per vertex is valid", (): void => {
    assert.deepEqual(check([target({}), target({ name: "frown", normals: [0, 0, 0] })]), []);
  });

  test("reports a repeated name and delta buffers of the wrong length", (): void => {
    assert.deepEqual(check([target({}), target({ positions: [0, 0], normals: [0, 0, 0, 0, 0, 0] })]), [
      ["type", "$t[1].name", "smile"],
      ["type", "$t[1].positions", 2],
      ["type", "$t[1].positions", 2],
      ["type", "$t[1].normals", 6],
    ]);
  });

  test("a sparse target holds one triple per strictly increasing index", (): void => {
    assert.deepEqual(check([target({ indices: [0, 2], positions: [1, 0, 0, 0, 1, 0], normals: [0, 0, 1, 0, 0, 1] })], 3), []);
    assert.deepEqual(check([target({ indices: [], positions: [] })], 3), []);
  });

  test("refuses unsorted, repeated and out-of-range sparse indices and mismatched lengths, with a reason", (): void => {
    const reasons: string[][] = [];
    const out = { push: (kind: string, path: string, message: string): void => void reasons.push([kind, path, message]) };
    validateMeshTargets(
      [
        target({ indices: [2, 1], positions: [0, 0, 0, 0, 0, 0] }),
        target({ name: "b", indices: [1, 1], positions: [0, 0, 0, 0, 0, 0] }),
        target({ name: "c", indices: [3, -1, 0.5], positions: [0, 0, 0, 0, 0, 0, 0, 0, 0] }),
        target({ name: "d", indices: [0, 1], positions: [0, 0, 0], normals: [0, 0, 0, 0, 0, 0, 0, 0, 0] }),
      ] as IAutoMovieMeshMorphTarget[],
      3,
      "$t",
      new Set(["jaw"]),
      out as unknown as IAutoMovieViolationAppendSink,
    );
    assert.deepEqual(reasons, [
      ["range", "$t[0].indices[1]", "sparse morph indices must strictly increase, but 1 follows 2"],
      ["range", "$t[1].indices[1]", "sparse morph indices must strictly increase, but 1 follows 1"],
      ["range", "$t[2].indices[0]", "sparse morph index must be an integer vertex reference in [0, 2], but was 3"],
      ["range", "$t[2].indices[1]", "sparse morph index must be an integer vertex reference in [0, 2], but was -1"],
      ["range", "$t[2].indices[2]", "sparse morph index must be an integer vertex reference in [0, 2], but was 0.5"],
      ["type", "$t[3].positions", "morph target positions must contain one delta triple per sparse index; expected length 6, but was 3"],
      ["type", "$t[3].normals", "morph target normals must contain one delta triple per sparse index; expected length 6, but was 9"],
    ]);
  });

  test("a driven target is valid on a model bone with increasing sources", (): void => {
    assert.deepEqual(check([target({ driver: driver("jaw", [0, 1]) })]), []);
  });

  test("a driven target may not take an expression or ARKit name, in any case", (): void => {
    assert.deepEqual(check([target({ name: "HAPPY", driver: driver("jaw", [0]) }), target({ name: "eyeblinkleft", driver: driver("jaw", [0]) })]).map((item) => item[2]), ["HAPPY", "eyeblinkleft"]);
  });

  test("a driver needs a model bone, a point, and strictly increasing sources", (): void => {
    assert.deepEqual(check([target({ driver: driver("tail", []) }), target({ name: "b", driver: driver("jaw", [0, 1, 1, 0.5]) })]), [
      ["type", "$t[0].driver.bone", "tail"],
      ["type", "$t[0].driver.curve.points", []],
      ["range", "$t[1].driver.curve.points[2].source", 1],
      ["range", "$t[1].driver.curve.points[3].source", 0.5],
    ]);
  });
});
